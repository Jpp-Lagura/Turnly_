import { defineStore } from 'pinia'
import { isValidEmail } from '~/utils/auth-schemas'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { computeAuditDiff, logAudit } from '~/utils/audit-logs'
import { useAuthStore } from '~/stores/auth'

const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']
let toastTimer

function initials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'
}

function titleRole(role) {
  const normalized = String(role || 'student').toLowerCase()
  if (normalized === 'instructor') return 'Instructor'
  if (normalized === 'admin') return 'Admin'
  return 'Student'
}

function mapApiUser(user, index = 0) {
  return {
    id: user.id,
    name: user.name || 'User',
    email: user.email || '',
    role: titleRole(user.role),
    status: user.status || 'Active',
    studentId: user.studentId || '',
    department: user.department || '',
    avatar: initials(user.name),
    color: AVATAR_COLORS[index % AVATAR_COLORS.length],
  }
}

function errorMessage(error, fallback) {
  const message = error?.data?.message ?? error?.response?._data?.message
  if (Array.isArray(message)) return message.join(' ')
  return typeof message === 'string' && message ? message : fallback
}

export const useAdminUsersStore = defineStore('admin-users', {
  state: () => ({
    users: [],
    search: '',
    roleFilter: 'All',
    statusFilter: 'All',
    page: 1,
    pageSize: 8,
    saving: false,
    refreshing: false,
    formErrors: {},
    toast: '',
  }),

  getters: {
    totalCount: (state) => state.users.length,
    activeCount: (state) => state.users.filter((user) => user.status === 'Active').length,
    inactiveCount: (state) => state.users.filter((user) => user.status === 'Inactive').length,
    filteredUsers: (state) => {
      const query = state.search.trim().toLowerCase()
      return state.users.filter((user) => {
        const matchesSearch =
          !query ||
          user.name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query) ||
          user.studentId.toLowerCase().includes(query) ||
          user.department.toLowerCase().includes(query)
        const matchesRole = state.roleFilter === 'All' || user.role === state.roleFilter
        const matchesStatus = state.statusFilter === 'All' || user.status === state.statusFilter
        return matchesSearch && matchesRole && matchesStatus
      })
    },
    pageCount() {
      return Math.max(1, Math.ceil(this.filteredUsers.length / this.pageSize))
    },
    pagedUsers() {
      const page = Math.min(this.page, this.pageCount)
      return this.filteredUsers.slice((page - 1) * this.pageSize, page * this.pageSize)
    },
    showingStart() {
      return this.filteredUsers.length ? (this.page - 1) * this.pageSize + 1 : 0
    },
    showingEnd() {
      return Math.min(this.page * this.pageSize, this.filteredUsers.length)
    },
  },

  actions: {
    showToast(message) {
      this.toast = message
      clearTimeout(toastTimer)
      toastTimer = setTimeout(() => { this.toast = '' }, 2400)
    },

    dismissToast() {
      this.toast = ''
    },

    clearFormError(field) {
      if (this.formErrors[field]) {
        const next = { ...this.formErrors }
        delete next[field]
        this.formErrors = next
      }
    },

    clearFormErrors() {
      this.formErrors = {}
    },

    validateUserForm({ mode, editingId, name, email }) {
      const nextErrors = {}
      if (!name) nextErrors.name = 'Full name is required.'
      else if (name.length < 2) nextErrors.name = 'Full name must be at least 2 characters.'
      else if (name.includes('@')) nextErrors.name = 'Full name cannot be an email address.'

      const editingAdmin = mode === 'edit' && email.toLowerCase() === 'admin'
      if (!email) nextErrors.email = 'Email address is required.'
      else if (!editingAdmin && !isValidEmail(email)) nextErrors.email = 'Please enter a valid email address.'
      else {
        const duplicate = this.users.some((user) =>
          String(user.email || '').trim().toLowerCase() === email.toLowerCase() &&
          (mode !== 'edit' || String(user.id) !== String(editingId))
        )
        if (duplicate) nextErrors.email = 'An account with this email already exists.'
      }

      this.formErrors = nextErrors
      return Object.keys(nextErrors).length === 0
    },

    async loadUsers(withAnim = false) {
      if (withAnim) this.refreshing = true
      try {
        const list = await apiFetch('users')
        if (!Array.isArray(list)) throw new TypeError('The users endpoint must return an array.')
        this.users = list.map(mapApiUser)
        if (withAnim) this.showToast('Users refreshed')
        return true
      } catch {
        this.showToast('Unable to load users from server')
        return false
      } finally {
        if (withAnim) this.refreshing = false
      }
    },

    async saveUser({ mode, editingId, form }) {
      const name = form.name.trim()
      const email = form.email.trim()
      if (!this.validateUserForm({ mode, editingId, name, email })) return false

      const roleLower = form.role.toLowerCase()
      const payload = {
        name,
        email,
        role: roleLower,
        status: form.status,
        studentId: roleLower === 'student' ? form.studentId.trim() || null : null,
        department: roleLower === 'instructor' ? form.department.trim() || null : null,
      }

      this.saving = true
      try {
        if (mode === 'add') {
          const created = await apiFetch('users', {
            method: 'POST',
            body: { ...payload, password: `${roleLower}123` },
          })
          this.users.unshift(mapApiUser(created, this.users.length))
          const auth = useAuthStore()
          const correlationId = createCorrelationId()
          void recordTransaction({
            type: 'User management',
            actor: auth.user?.name || 'Admin',
            actorRole: 'Admin',
            actorEmail: auth.user?.email || '',
            userId: auth.user?.id ?? null,
            description: `Created ${roleLower} account for ${name}`,
            status: 'Success',
          })
          void logActivity({
            user: auth.user,
            activity_type: 'USER_ACTION',
            module: 'User Management',
            action: 'CREATE',
            description: `Created ${roleLower} account for ${name}`,
            reference_id: String(created.id),
          })
          void logAudit({
            actor: auth.user,
            event_category: 'USER_MANAGEMENT',
            action: 'USER_CREATED',
            target_type: 'USER',
            target_id: String(created.id),
            old_values: null,
            new_values: payload,
            status: 'SUCCESS',
            correlation_id: correlationId,
          })
          this.showToast(`${name} added`)
          return true
        }

        if (mode !== 'edit' || editingId == null) return false
        const index = this.users.findIndex((user) => String(user.id) === String(editingId))
        const previous = index >= 0 ? this.users[index] : null
        const beforeSnapshot = previous
          ? {
              name: previous.name,
              email: previous.email,
              role: String(previous.role || '').toLowerCase(),
              status: previous.status,
              studentId: previous.studentId || null,
              department: previous.department || null,
            }
          : {}

        const updated = await apiFetch(`users/${editingId}`, { method: 'PATCH', body: payload })
        if (index >= 0) {
          this.users[index] = mapApiUser({ ...this.users[index], ...updated, id: editingId }, index)
        }
        const diff = computeAuditDiff(beforeSnapshot, payload)
        const roleChanged = Boolean(
          diff.old_values && Object.prototype.hasOwnProperty.call(diff.old_values, 'role')
        )
        const auth = useAuthStore()
        const correlationId = createCorrelationId()
        void recordTransaction({
          type: 'User management',
          actor: auth.user?.name || 'Admin',
          actorRole: 'Admin',
          actorEmail: auth.user?.email || '',
          userId: auth.user?.id ?? null,
          description: `Updated user account details for ${name}`,
          status: 'Success',
        })
        void logActivity({
          user: auth.user,
          activity_type: 'USER_ACTION',
          module: 'User Management',
          action: 'UPDATE',
          description: roleChanged
            ? `Updated role for ${name} to ${form.role}`
            : `Updated user account details for ${name}`,
          reference_id: String(editingId),
        })
        if (diff.hasChanges) {
          void logAudit({
            actor: auth.user,
            event_category: roleChanged ? 'ACCESS_CONTROL' : 'USER_MANAGEMENT',
            action: roleChanged ? 'ROLE_UPDATED' : 'USER_UPDATED',
            target_type: 'USER',
            target_id: String(editingId),
            old_values: diff.old_values,
            new_values: diff.new_values,
            status: 'SUCCESS',
            correlation_id: correlationId,
          })
        }
        this.showToast(`Updated ${name}`)
        return true
      } catch (error) {
        this.showToast(errorMessage(error, 'Unable to save this user.'))
        return false
      } finally {
        this.saving = false
      }
    },

    async toggleStatus(userId) {
      const user = this.users.find((item) => String(item.id) === String(userId))
      if (!user) return false
      const previousStatus = user.status
      const nextStatus = previousStatus === 'Active' ? 'Inactive' : 'Active'
      try {
        await apiFetch(`users/${user.id}`, { method: 'PATCH', body: { status: nextStatus } })
      } catch (error) {
        this.showToast(errorMessage(error, 'Unable to update this user status.'))
        return false
      }
      user.status = nextStatus
      const auth = useAuthStore()
      const correlationId = createCorrelationId()
      void recordTransaction({
        type: 'User management',
        actor: auth.user?.name || 'Admin',
        actorRole: 'Admin',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Marked ${user.name} as ${nextStatus}`,
        status: 'Success',
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'User Management',
        action: 'UPDATE',
        description: `Changed account status for ${user.name} to ${nextStatus}`,
        reference_id: String(user.id),
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACCESS_CONTROL',
        action: 'STATUS_UPDATED',
        target_type: 'USER',
        target_id: String(user.id),
        old_values: { status: previousStatus },
        new_values: { status: nextStatus },
        status: 'SUCCESS',
        correlation_id: correlationId,
      })
      this.showToast(`${user.name} is now ${nextStatus.toLowerCase()}`)
      return true
    },

    async removeUser(userId) {
      const user = this.users.find((item) => String(item.id) === String(userId))
      if (!user) return false
      try {
        await apiFetch(`users/${user.id}`, { method: 'DELETE' })
      } catch (error) {
        this.showToast(errorMessage(error, 'Unable to delete this user.'))
        return false
      }

      this.users = this.users.filter((item) => String(item.id) !== String(user.id))
      const auth = useAuthStore()
      const correlationId = createCorrelationId()
      void recordTransaction({
        type: 'User management',
        actor: auth.user?.name || 'Admin',
        actorRole: 'Admin',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Deleted user account ${user.name}`,
        status: 'Warning',
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'User Management',
        action: 'DELETE',
        description: `Deleted user account ${user.name}`,
        reference_id: String(user.id),
      })
      void logAudit({
        actor: auth.user,
        event_category: 'USER_MANAGEMENT',
        action: 'USER_DELETED',
        target_type: 'USER',
        target_id: String(user.id),
        old_values: {
          name: user.name,
          email: user.email,
          role: String(user.role || '').toLowerCase(),
          status: user.status,
          studentId: user.studentId || null,
          department: user.department || null,
        },
        new_values: null,
        status: 'SUCCESS',
        correlation_id: correlationId,
      })
      this.showToast(`Deleted ${user.name}`)
      return true
    },
  },
})
