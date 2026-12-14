import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { fetchTables } from '~/utils/db'
import { formatDate, formatTime } from '~/utils/datetime'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { computeAuditDiff, logAudit } from '~/utils/audit-logs'
import { DEFAULT_SEMESTER, SEMESTERS } from '~/constants/semesters'

const clone = (v) => JSON.parse(JSON.stringify(v))
const KEY = (id) => `submithub:settings:${id}`
export const THEME_STORAGE_KEY = 'turnly:theme'
const VALID_THEMES = new Set(['light', 'dark', 'system'])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SAMPLE = '2026-10-13T14:18:00Z'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const passwordOk = (p) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)
let themeTransitionTimer
let themeRevision = 0
let pendingLoadPromise = null
let pendingLoadUid = null

function readStoredTheme() {
  if (!import.meta.client) return null
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    return VALID_THEMES.has(raw) ? raw : null
  } catch {
    return null
  }
}

function writeStoredTheme(theme) {
  if (!import.meta.client || !VALID_THEMES.has(theme)) return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* storage full or blocked */
  }
}

const DEFAULT_OPTIONS = {
  themes: [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' }
  ],
  timezones: [
    { value: 'America/New_York', label: 'Eastern Time (New York)' },
    { value: 'America/Chicago', label: 'Central Time (Chicago)' },
    { value: 'America/Denver', label: 'Mountain Time (Denver)' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
    { value: 'UTC', label: 'UTC' }
  ],
  dateFormats: [
    { value: 'mdy-short', name: 'Month day, year' },
    { value: 'dmy-short', name: 'Day month year' },
    { value: 'mdy', name: 'MM/DD/YYYY' },
    { value: 'iso', name: 'YYYY-MM-DD' }
  ],
  timeFormats: [
    { value: '12h', name: '12-hour' },
    { value: '24h', name: '24-hour' }
  ],
  notificationTypes: [
    { key: 'assignmentReminders', title: 'Assignment reminders', text: 'Get notified before an assignment is due.' },
    { key: 'gradePosted', title: 'Grades posted', text: 'Know when an instructor posts a grade.' },
    { key: 'instructorFeedback', title: 'Instructor feedback', text: 'Get updates when feedback is added to your work.' },
    { key: 'courseAnnouncements', title: 'Course announcements', text: 'Stay up to date with announcements from your courses.' }
  ],
  remindBefore: [
    { value: '1-hour', label: '1 hour before' },
    { value: '1-day', label: '1 day before' },
    { value: '3-days', label: '3 days before' }
  ],
  delivery: [
    { value: 'in-app', label: 'In-app only' },
    { value: 'email', label: 'Email only' },
    { value: 'both', label: 'In-app and email' }
  ]
}

const emptyPreferences = () => ({
  profile: { firstName: '', lastName: '', displayName: '', email: '', avatar: null },
  workspace: { semester: DEFAULT_SEMESTER },
  appearance: { theme: 'light', timezone: 'America/New_York', dateFormat: 'mdy-short', timeFormat: '12h' },
  notifications: {
    assignmentReminders: true,
    gradePosted: true,
    instructorFeedback: true,
    courseAnnouncements: true,
    remindBefore: '1-day',
    delivery: 'in-app'
  }
})

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    userId: 1,
    settingsRecordId: null,
    settingsRecordUserId: null,
    loaded: false,
    hasSaved: false,
    savedAt: null,

    saved: emptyPreferences(),
    draft: emptyPreferences(),
    account: { role: 'Student', passwordChangedAt: null, twoFactor: false, sessions: [] },
    semesters: [...SEMESTERS],
    options: clone(DEFAULT_OPTIONS)
  }),

  getters: {
    isDirty: (s) => JSON.stringify(s.draft) !== JSON.stringify(s.saved),

    errors(state) {
      const p = state.draft.profile
      const n = state.draft.notifications
      const e = {}
      if (!p.firstName.trim()) e.firstName = 'First name is required.'
      if (!p.lastName.trim()) e.lastName = 'Last name is required.'
      if (p.displayName.trim().length > 60) e.displayName = 'Use 60 characters or fewer.'
      const email = p.email.trim()
      const allowAdminHandle = state.account.role === 'Admin' && email.toLowerCase() === 'admin'
      if (email && !allowAdminHandle && !EMAIL_RE.test(email)) e.email = 'Enter a valid email address.'
      else if (!email && n.delivery !== 'in-app') e.email = 'Add a contact email to receive email notifications.'
      return e
    },

    isValid() {
      return Object.keys(this.errors).length === 0
    },

    initials(state) {
      const p = state.draft.profile
      const src = (p.displayName || `${p.firstName} ${p.lastName}`).trim()
      return src.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
    },

    profileSubtitle(state) {
      const sem = state.draft.workspace.semester.replace(/^(\w+)\s(\d{4})$/, '$1 semester $2')
      return `${state.account.role} · ${sem}`
    },

    /* Formatters that follow the saved preferences. Use them anywhere in the app. */
    fmtDate: (s) => (v) => formatDate(v, s.saved.appearance.dateFormat, s.saved.appearance.timezone),
    fmtTime: (s) => (v) => formatTime(v, s.saved.appearance.timeFormat, s.saved.appearance.timezone),

    dateFormatOptions: (s) =>
      s.options.dateFormats.map((o) => ({ value: o.value, label: formatDate(SAMPLE, o.value, 'UTC') })),

    timeFormatOptions: (s) =>
      s.options.timeFormats.map((o) => ({ value: o.value, label: `${o.name} (${formatTime(SAMPLE, o.value, 'UTC')})` })),

    bannerText(state) {
      if (!state.hasSaved) return 'Preferences shown are a suggested setup. Save changes to apply your choices.'
      const when = `${this.fmtDate(state.savedAt)} at ${this.fmtTime(state.savedAt)}`
      return `Your preferences were last saved on ${when}.`
    }
  },

  actions: {
    setIdentity(user) {
      if (!user) return
      const nameParts = String(user.name || '').trim().split(/\s+/)
      const defaultFirst = nameParts.shift() ?? ''
      const defaultLast = nameParts.join(' ')
      const isDifferentUser = String(this.userId) !== String(user.id)

      const cur = isDifferentUser ? {} : (this.saved.profile || {})
      const profile = {
        ...this.saved.profile,
        firstName: cur.firstName || defaultFirst,
        lastName: cur.lastName || defaultLast,
        displayName: cur.displayName || user.name || '',
        email: cur.email || user.email || '',
      }

      this.userId = user.id
      this.account.role = user.role === 'instructor' ? 'Instructor' : user.role === 'admin' ? 'Admin' : 'Student'
      this.saved.profile = profile
      this.draft.profile = clone(profile)
    },

    async load() {
      const uid = useAuthStore().user?.id ?? this.userId
      if (!import.meta.client || (this.loaded && String(this.userId) === String(uid))) return
      if (pendingLoadPromise && String(pendingLoadUid) === String(uid)) {
        return pendingLoadPromise
      }
      pendingLoadUid = uid
      const loadStartThemeRevision = themeRevision
      pendingLoadPromise = (async () => {
        const inFlightTheme = this.saved.appearance?.theme
        this.userId = uid
        let settings = []
        let sessions = []
        try {
          const tables = await fetchTables(['settings', 'sessions'])
          settings = tables.settings
          sessions = tables.sessions
        } catch {
          /* Fall back cleanly to localStorage and defaults if API is temporarily unavailable */
        }
        const record =
          settings.find((item) => String(item.userId) === String(uid)) ??
          null
        this.settingsRecordId = record?.id ?? null
        this.settingsRecordUserId = record?.userId ?? null

        const base = emptyPreferences()
        if (record) {
          for (const k of Object.keys(base)) {
            base[k] = { ...base[k], ...(record[k] ?? {}) }
          }
        }

        const userSessions = sessions.filter((s) =>
          record ? String(s.userId) === String(record.userId) : true
        )

        this.saved = clone(base)
        this.draft = clone(base)
        this.savedAt = record?.savedAt ?? null
        this.hasSaved = Boolean(record?.savedAt)
        this.account = {
          role: record?.account?.role || 'Student',
          passwordChangedAt: record?.account?.passwordChangedAt ?? null,
          twoFactor: Boolean(record?.account?.twoFactorEnabled),
          sessions: clone(userSessions.length ? userSessions : sessions)
        }
        this.semesters = [...SEMESTERS]
        this.options = clone(DEFAULT_OPTIONS)

        let hasLocalPrefs = false
        try {
          const raw = localStorage.getItem(KEY(this.userId))
          if (raw) {
            const stored = JSON.parse(raw)
            const prefs = {}
            for (const k of Object.keys(base)) prefs[k] = { ...base[k], ...(stored.preferences?.[k] ?? {}) }
            this.saved = prefs
            this.draft = clone(prefs)
            this.account = { ...this.account, ...(stored.account ?? {}) }
            this.savedAt = stored.savedAt ?? null
            this.hasSaved = Boolean(stored.savedAt)
            hasLocalPrefs = Boolean(stored.preferences?.appearance?.theme)
          }
        } catch {
          /* ignore corrupted storage and keep defaults */
        }

        if (themeRevision !== loadStartThemeRevision && VALID_THEMES.has(inFlightTheme)) {
          const latestTheme = readStoredTheme() || this.saved.appearance.theme || inFlightTheme
          this.saved.appearance.theme = latestTheme
          this.draft.appearance.theme = latestTheme
          this.persist()
        } else if (!hasLocalPrefs && !this.hasSaved) {
          const publicTheme = readStoredTheme()
          if (publicTheme) {
            this.saved.appearance.theme = publicTheme
            this.draft.appearance.theme = publicTheme
          }
        }

        this.loaded = true
        writeStoredTheme(this.saved.appearance.theme)
        this.applyTheme(this.saved.appearance.theme, false)
      })().finally(() => {
        pendingLoadPromise = null
        pendingLoadUid = null
      })
      return pendingLoadPromise
    },

    persist() {
      if (!import.meta.client) return
      try {
        localStorage.setItem(
          KEY(this.userId),
          JSON.stringify({ preferences: this.saved, account: this.account, savedAt: this.savedAt })
        )
      } catch {
        /* storage full or blocked */
      }
    },

    async save() {
      if (!this.isValid) return false
      const auth = useAuthStore()
      const previousFlat = {
        displayName: this.saved.profile?.displayName || '',
        email: this.saved.profile?.email || '',
        semester: this.saved.workspace?.semester || '',
        theme: this.saved.appearance?.theme || 'light',
        timezone: this.saved.appearance?.timezone || '',
        dateFormat: this.saved.appearance?.dateFormat || '',
        timeFormat: this.saved.appearance?.timeFormat || '',
        delivery: this.saved.notifications?.delivery || 'in-app',
      }
      const next = clone(this.draft)
      next.profile.firstName = next.profile.firstName.trim()
      next.profile.lastName = next.profile.lastName.trim()
      next.profile.email = next.profile.email.trim()
      next.profile.displayName = next.profile.displayName.trim() || `${next.profile.firstName} ${next.profile.lastName}`
      const nextFlat = {
        displayName: next.profile.displayName,
        email: next.profile.email,
        semester: next.workspace?.semester || '',
        theme: next.appearance?.theme || 'light',
        timezone: next.appearance?.timezone || '',
        dateFormat: next.appearance?.dateFormat || '',
        timeFormat: next.appearance?.timeFormat || '',
        delivery: next.notifications?.delivery || 'in-app',
      }
      const diff = computeAuditDiff(previousFlat, nextFlat)

      this.saved = next
      this.draft = clone(next)
      this.savedAt = new Date().toISOString()
      this.hasSaved = true
      this.persist()
      writeStoredTheme(next.appearance.theme)
      this.applyTheme(next.appearance.theme, false)
      auth.updateSessionUser({
        name: next.profile.displayName,
        email: next.profile.email || auth.user?.email,
      })
      await this.syncSettingsToServer(next, diff)
      return true
    },

    async syncSettingsToServer(next, diff = null) {
      const auth = useAuthStore()
      const uid = auth.user?.id ?? this.userId
      const payload = {
        userId: uid,
        profile: next.profile,
        workspace: next.workspace,
        appearance: next.appearance,
        notifications: next.notifications,
        savedAt: this.savedAt,
        account: {
          role: this.account.role,
          passwordChangedAt: this.account.passwordChangedAt,
          twoFactorEnabled: this.account.twoFactor,
        },
      }
      try {
        if (this.settingsRecordId && String(this.settingsRecordUserId) === String(uid)) {
          await apiFetch(`settings/${this.settingsRecordId}`, { method: 'PATCH', body: payload })
        } else {
          const created = await apiFetch('settings', { method: 'POST', body: payload })
          if (created?.id != null) {
            this.settingsRecordId = created.id
            this.settingsRecordUserId = uid
          }
        }

        if (uid != null && next.profile.displayName) {
          const userPatch = { name: next.profile.displayName }
          if (next.profile.email) userPatch.email = next.profile.email
          await apiFetch(`users/${uid}`, {
            method: 'PATCH',
            body: userPatch,
          }).catch(() => {})
        }

        const corrId = createCorrelationId()
        void recordTransaction({
          type: 'Settings',
          actor: next.profile.displayName || auth.user?.name || 'User',
          actorRole: capitalizeRole(auth.user?.role || this.account.role),
          actorEmail: next.profile.email || auth.user?.email || '',
          userId: uid,
          description: `Updated ${String(this.account.role || 'account').toLowerCase()} settings`,
          status: 'Success',
        }).catch(() => {})

        void logActivity({
          user: auth.user,
          user_id: uid,
          username: next.profile.displayName || auth.user?.name || 'User',
          user_role: auth.user?.role || this.account.role,
          activity_type: 'USER_ACTION',
          module: 'Settings',
          action: 'UPDATE',
          description: `Updated ${String(this.account.role || 'account').toLowerCase()} settings`,
          reference_id: corrId,
        })

        if (diff?.hasChanges) {
          void logAudit({
            actor: auth.user,
            actor_id: uid,
            actor_username: next.profile.displayName || auth.user?.name || 'User',
            actor_role: auth.user?.role || this.account.role,
            event_category: 'SYSTEM_SETTINGS',
            action: 'SETTINGS_UPDATED',
            target_type: 'SETTINGS',
            target_id: `user-${uid}`,
            old_values: diff.old_values,
            new_values: diff.new_values,
            status: 'SUCCESS',
            correlation_id: corrId,
          })
        }
      } catch {
        /* localStorage persistence remains active even if API is offline */
      }
    },

    discard() {
      this.draft = clone(this.saved)
      this.applyTheme(this.saved.appearance.theme)
    },

    syncStoredTheme() {
      if (!import.meta.client) return
      const domPref = document.documentElement?.dataset?.themePref
      const domTheme = document.documentElement?.dataset?.theme
      const stored =
        readStoredTheme() ||
        (VALID_THEMES.has(domPref) ? domPref : VALID_THEMES.has(domTheme) ? domTheme : null)
      if (stored) {
        this.saved.appearance.theme = stored
        this.draft.appearance.theme = stored
        this.applyTheme(stored, false)
      }
    },

    /* Theme: applies immediately across the app and persists across pages. */
    setTheme(theme) {
      if (!VALID_THEMES.has(theme)) return
      themeRevision += 1
      const prevTheme = this.saved.appearance.theme
      this.draft.appearance.theme = theme
      this.saved.appearance.theme = theme
      writeStoredTheme(theme)
      this.applyTheme(theme)
      this.persist()
      if (this.settingsRecordId) {
        void apiFetch(`settings/${this.settingsRecordId}`, {
          method: 'PATCH',
          body: { appearance: this.saved.appearance },
        }).catch(() => {})
      }
      if (prevTheme !== theme) {
        const auth = useAuthStore()
        if (!auth.user) return
        const uid = auth.user.id ?? this.userId
        const corrId = createCorrelationId()
        void logActivity({
          user: auth.user,
          activity_type: 'USER_ACTION',
          module: 'Settings',
          action: 'UPDATE',
          description: `Switched interface theme from ${prevTheme} to ${theme}`,
          reference_id: corrId,
        })
        void logAudit({
          actor: auth.user,
          event_category: 'SYSTEM_SETTINGS',
          action: 'SETTINGS_UPDATED',
          target_type: 'SETTINGS',
          target_id: `user-${uid}`,
          old_values: { theme: prevTheme },
          new_values: { theme },
          status: 'SUCCESS',
          correlation_id: corrId,
        })
      }
    },

    applyTheme(theme, animate = true) {
      if (!import.meta.client) return
      const el = document.documentElement
      clearTimeout(themeTransitionTimer)
      if (animate) {
        el.classList.add('theme-transition')
        themeTransitionTimer = setTimeout(() => {
          el.classList.remove('theme-transition')
          themeTransitionTimer = null
        }, 320)
      } else {
        el.classList.remove('theme-transition')
      }
      el.dataset.theme = theme === 'light' ? 'light' : 'dark'
      el.dataset.themePref = theme
    },

    /* Photo: validated, cropped square and downscaled before storing. */
    async setAvatar(file) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'Use a PNG, JPG or WebP image.'
      if (file.size > 3 * 1024 * 1024) return 'Image is larger than 3 MB.'
      try {
        const bmp = await createImageBitmap(file)
        const size = 256
        const side = Math.min(bmp.width, bmp.height)
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        canvas.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size)
        this.draft.profile.avatar = canvas.toDataURL('image/jpeg', 0.85)
        return ''
      } catch {
        return 'Could not read that image.'
      }
    },

    removeAvatar() {
      this.draft.profile.avatar = null
    },

    async changePassword({ current, next, confirm }) {
      if (!current) return { ok: false, error: 'Enter your current password.' }
      if (!passwordOk(next)) return { ok: false, error: 'New password does not meet the requirements.' }
      if (next === current) return { ok: false, error: 'New password must be different from the current one.' }
      if (next !== confirm) return { ok: false, error: 'Passwords do not match.' }

      const auth = useAuthStore()
      const uid = auth.user?.id ?? this.userId

      try {
        const prevChangedAt = this.account.passwordChangedAt ?? null
        await apiFetch(`users/${uid}/password`, {
          method: 'PATCH',
          body: { currentPassword: current, newPassword: next, confirmPassword: confirm },
        })

        const changedAt = new Date().toISOString()
        this.account.passwordChangedAt = changedAt
        this.persist()

        if (this.settingsRecordId && String(this.settingsRecordUserId) === String(uid)) {
          void apiFetch(`settings/${this.settingsRecordId}`, {
            method: 'PATCH',
            body: {
              account: {
                role: this.account.role,
                passwordChangedAt: changedAt,
                twoFactorEnabled: this.account.twoFactor,
              },
            },
          }).catch(() => {})
        }

        const corrId = createCorrelationId()
        void recordTransaction({
          type: 'Settings',
          actor: auth.user?.name || 'User',
          actorRole: capitalizeRole(auth.user?.role),
          actorEmail: auth.user?.email || '',
          userId: uid,
          description: 'Updated account password',
          status: 'Success',
          timeline: [
            { title: 'Current password verified', detail: 'Verified credentials against the backend account', actor: 'Auth Service', status: 'Success' },
            { title: 'Password updated', detail: 'Saved the new password hash to the user account', actor: auth.user?.name || 'User', status: 'Success' },
          ],
        })
        void logActivity({
          user: auth.user,
          user_id: uid,
          username: auth.user?.name || 'User',
          user_role: auth.user?.role,
          activity_type: 'USER_ACTION',
          module: 'Security',
          action: 'UPDATE',
          description: 'Updated account password',
          reference_id: corrId,
        })
        void logAudit({
          actor: auth.user,
          actor_id: uid,
          actor_username: auth.user?.name || 'User',
          actor_role: auth.user?.role,
          event_category: 'AUTHENTICATION',
          action: 'PASSWORD_CHANGED',
          target_type: 'USER',
          target_id: String(uid),
          old_values: { passwordChangedAt: prevChangedAt },
          new_values: { passwordChangedAt: changedAt },
          status: 'SUCCESS',
          correlation_id: corrId,
        })

        return { ok: true }
      } catch (error) {
        const corrId = createCorrelationId()
        void logAudit({
          actor: auth.user,
          actor_id: uid,
          actor_username: auth.user?.name || 'User',
          actor_role: auth.user?.role,
          event_category: 'AUTHENTICATION',
          action: 'PASSWORD_CHANGE_FAILED',
          target_type: 'USER',
          target_id: String(uid),
          old_values: null,
          new_values: null,
          status: 'FAILURE',
          correlation_id: corrId,
        })
        const message = error?.data?.message ?? error?.response?._data?.message
        return {
          ok: false,
          error: Array.isArray(message)
            ? message.join(' ')
            : typeof message === 'string' && message
              ? message
              : 'Unable to update password. Please try again.',
        }
      }
    },

    async enableTwoFactor(code) {
      if (!/^\d{6}$/.test(code)) return { ok: false, error: 'Enter the 6-digit code.' }
      await wait(500)
      const prev = Boolean(this.account.twoFactor)
      this.account.twoFactor = true
      this.persist()
      const auth = useAuthStore()
      const corrId = createCorrelationId()
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Security',
        action: 'UPDATE',
        description: 'Enabled two-factor authentication',
        reference_id: corrId,
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACCESS_CONTROL',
        action: 'TWO_FACTOR_UPDATED',
        target_type: 'USER',
        target_id: String(auth.user?.id ?? this.userId),
        old_values: { twoFactorEnabled: prev },
        new_values: { twoFactorEnabled: true },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
      return { ok: true }
    },

    disableTwoFactor() {
      const prev = Boolean(this.account.twoFactor)
      this.account.twoFactor = false
      this.persist()
      const auth = useAuthStore()
      const corrId = createCorrelationId()
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Security',
        action: 'UPDATE',
        description: 'Disabled two-factor authentication',
        reference_id: corrId,
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACCESS_CONTROL',
        action: 'TWO_FACTOR_UPDATED',
        target_type: 'USER',
        target_id: String(auth.user?.id ?? this.userId),
        old_values: { twoFactorEnabled: prev },
        new_values: { twoFactorEnabled: false },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
    },

    signOutSession(id) {
      this.account.sessions = this.account.sessions.filter((s) => s.id !== id)
      this.persist()
    },

    signOutOtherSessions() {
      this.account.sessions = this.account.sessions.filter((s) => s.current)
      this.persist()
    },

    resetAll() {
      if (import.meta.client) localStorage.removeItem(KEY(this.userId))
      this.loaded = false
      this.hasSaved = false
      this.savedAt = null
      return this.load()
    }
  }
})
