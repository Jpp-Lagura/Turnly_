
import { apiFetch } from '~/utils/api'
import { resolveAuthErrorMessage } from '~/utils/auth-schemas'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'

/**
 * @typedef {object} AuthUser
 * @property {string | number} id
 * @property {string} name
 * @property {string} email
 * @property {'student' | 'instructor' | 'admin'} role
 * @property {string} studentId
 * @property {string} department
 */

export const useAuthStore = defineStore('auth', () => {
  /** @type {import('vue').Ref<AuthUser | null>} */
  const user = ref(null)
  const users = ref([])

  const isAuthenticated = computed(() => !!user.value)
  const validRoles = ['student', 'instructor', 'admin']

  function validateSessionResponse(response, action) {
    if (!response?.access_token || !response?.user) {
      throw new TypeError(`The backend ${action} response is missing its session data.`)
    }
    if (!validRoles.includes(response.user.role)) {
      throw new TypeError('This account does not have a valid role assigned.')
    }
  }

  function initialize() {
    if (!import.meta.client) return

    try {
      const savedUser =
        localStorage.getItem('turnly_user') ||
        sessionStorage.getItem('turnly_user')
      const savedToken =
        localStorage.getItem('turnly_access_token') ||
        sessionStorage.getItem('turnly_access_token')

      user.value = savedUser && savedToken ? JSON.parse(savedUser) : null
      if (!savedToken) {
        localStorage.removeItem('turnly_user')
        sessionStorage.removeItem('turnly_user')
      }
    } catch {
      localStorage.removeItem('turnly_user')
      sessionStorage.removeItem('turnly_user')
      localStorage.removeItem('turnly_access_token')
      sessionStorage.removeItem('turnly_access_token')
      user.value = null
    }
  }

  async function login(payload) {
    const emailLower = payload.email.trim().toLowerCase()
    let response
    try {
      response = await apiFetch('auth/login', {
        method: 'POST',
        body: { email: emailLower, password: payload.password },
      })
    } catch (error) {
      const fallbackMessage =
        emailLower === 'admin' ? 'Unauthorized' : 'Incorrect email or password'
      const reason = resolveAuthErrorMessage(error, fallbackMessage)
      const now = Date.now()
      await recordTransaction({
        type: 'Failed sign-in',
        actor: payload.email.trim() || 'Unknown visitor',
        actorRole: 'Guest',
        actorEmail: emailLower,
        description: `Failed sign-in attempt (${reason})`,
        status: 'Failed',
        timeline: [
          {
            id: 'ev-1',
            time: new Date(now - 2000).toISOString(),
            title: 'Login attempted',
            detail: `Submitted ${emailLower || 'empty identifier'} for authentication`,
            actor: payload.email.trim() || 'Visitor',
            status: 'Pending',
          },
          {
            id: 'ev-2',
            time: new Date(now).toISOString(),
            title: 'Authentication rejected',
            detail: reason,
            actor: 'Auth Service',
            status: 'Failed',
          },
        ],
      })
      void logAudit({
        actor_username: emailLower || 'Unknown visitor',
        actor_role: 'Unauthenticated',
        event_category: 'AUTHENTICATION',
        action: 'LOGIN_FAILED',
        target_type: 'AUTH_SESSION',
        target_id: emailLower || 'unknown',
        old_values: null,
        new_values: { identifier: emailLower || 'empty', reason },
        status: 'FAILURE',
      })
      const authError = new Error(reason)
      authError.statusCode = error?.statusCode ?? error?.status ?? 401
      authError.data = error?.data ?? error?.response?._data
      throw authError
    }

    validateSessionResponse(response, 'login')

    const safeUser = { ...response.user }
    delete safeUser.password
    user.value = safeUser
    persistSession(safeUser, response.access_token, Boolean(payload.remember))

    const now = Date.now()
    await recordTransaction({
      type: 'Sign-in',
      actor: safeUser.name,
      actorRole: capitalizeRole(safeUser.role),
      actorEmail: safeUser.email,
      userId: safeUser.id,
      description: `Signed in to ${safeUser.role} workspace`,
      status: 'Success',
      timeline: [
        {
          id: 'ev-1',
          time: new Date(now - 1500).toISOString(),
          title: 'Credentials verified',
          detail: `Authenticated ${safeUser.email} with role ${safeUser.role}`,
          actor: 'Auth Service',
          status: 'Success',
        },
        {
          id: 'ev-2',
          time: new Date(now).toISOString(),
          title: 'Session issued',
          detail: `Redirected ${safeUser.name} to ${homeFor(safeUser.role)}`,
          actor: 'Auth Service',
          status: 'Success',
        },
      ],
    })

    void logActivity({
      user: safeUser,
      activity_type: 'AUTH',
      module: 'Authentication',
      action: 'LOGIN',
      description: `Signed in to ${capitalizeRole(safeUser.role)} workspace`,
      reference_id: homeFor(safeUser.role),
    })

    return safeUser
  }

  async function signup(payload) {
    let response
    try {
      response = await apiFetch('auth/register', {
        method: 'POST',
        body: {
          name: payload.name.trim(),
          studentId: payload.role === 'student' ? payload.studentId.trim() : undefined,
          department: payload.role === 'instructor' ? payload.department : undefined,
          email: payload.email.trim().toLowerCase(),
          password: payload.password,
          role: payload.role,
        },
      })
    } catch (error) {
      const message = resolveAuthErrorMessage(
        error,
        'Unable to create your account. Please check your details and try again.'
      )
      const signupError = new Error(message)
      signupError.statusCode = error?.statusCode ?? error?.status
      signupError.data = error?.data ?? error?.response?._data
      throw signupError
    }
    validateSessionResponse(response, 'registration')

    const safeUser = { ...response.user }
    delete safeUser.password
    user.value = safeUser
    persistSession(safeUser, response.access_token, true)

    const now = Date.now()
    await recordTransaction({
      type: 'Sign-in',
      actor: safeUser.name,
      actorRole: capitalizeRole(safeUser.role),
      actorEmail: safeUser.email,
      userId: safeUser.id,
      description: `Registered and signed in to ${safeUser.role} workspace`,
      status: 'Success',
      timeline: [
        {
          id: 'ev-1',
          time: new Date(now - 2000).toISOString(),
          title: 'Account created',
          detail: `Registered ${safeUser.email} as ${safeUser.role}`,
          actor: 'Auth Service',
          status: 'Success',
        },
        {
          id: 'ev-2',
          time: new Date(now).toISOString(),
          title: 'Session issued',
          detail: `Redirected ${safeUser.name} to ${homeFor(safeUser.role)}`,
          actor: 'Auth Service',
          status: 'Success',
        },
      ],
    })

    const signupCorr = createCorrelationId()
    void logActivity({
      user: safeUser,
      activity_type: 'USER_ACTION',
      module: 'Authentication',
      action: 'CREATE',
      description: `Registered and signed in as ${capitalizeRole(safeUser.role)}`,
      reference_id: String(safeUser.id),
    })
    void logAudit({
      actor: safeUser,
      event_category: 'USER_MANAGEMENT',
      action: 'USER_CREATED',
      target_type: 'USER',
      target_id: String(safeUser.id),
      old_values: null,
      new_values: {
        name: safeUser.name,
        email: safeUser.email,
        role: safeUser.role,
        status: safeUser.status,
      },
      status: 'SUCCESS',
      correlation_id: signupCorr,
    })

    return safeUser
  }

  async function logout() {
    const current = user.value

    if (current?.id != null) {
      await recordTransaction({
        type: 'Sign-out',
        actor: current.name || 'User',
        actorRole: capitalizeRole(current.role),
        actorEmail: current.email || '',
        userId: current.id,
        description: `Signed out of ${current.role || 'workspace'} session`,
        status: 'Success',
      }).catch(() => {})

      await logActivity({
        user: current,
        activity_type: 'AUTH',
        module: 'Authentication',
        action: 'LOGOUT',
        description: `Signed out of ${capitalizeRole(current.role)} session`,
        reference_id: '/auth',
      })
    }

    user.value = null
    if (import.meta.client) {
      localStorage.removeItem('turnly_user')
      sessionStorage.removeItem('turnly_user')
      localStorage.removeItem('turnly_access_token')
      sessionStorage.removeItem('turnly_access_token')
    }
  }

  function persistSession(sessionUser, accessToken, remember) {
    if (!import.meta.client) return
    const storage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage
    storage.setItem('turnly_user', JSON.stringify(sessionUser))
    storage.setItem('turnly_access_token', accessToken)
    otherStorage.removeItem('turnly_user')
    otherStorage.removeItem('turnly_access_token')
  }

  function updateSessionUser(patch) {
    if (!user.value) return
    const updated = { ...user.value, ...patch }
    user.value = updated
    if (import.meta.client) {
      if (localStorage.getItem('turnly_user') != null) {
        localStorage.setItem('turnly_user', JSON.stringify(updated))
      } else if (sessionStorage.getItem('turnly_user') != null) {
        sessionStorage.setItem('turnly_user', JSON.stringify(updated))
      }
    }
  }

  function homeFor(role) {
    if (role === 'student') return '/student/dashboard'
    if (role === 'admin') return '/admin/dashboard'
    return '/instructor/dashboard'
  }

  async function requestPasswordReset(payload) {
    const emailLower = String(payload?.email || '').trim().toLowerCase()
    let response
    try {
      response = await apiFetch('auth/forgot-password', {
        method: 'POST',
        body: { email: emailLower },
      })
    } catch (error) {
      const reason = resolveAuthErrorMessage(
        error,
        'Unable to request a password reset. Please try again.'
      )
      if (isAuthenticated.value) {
        void logAudit({
          actor_username: emailLower || 'Unknown visitor',
          actor_role: 'Unauthenticated',
          event_category: 'AUTHENTICATION',
          action: 'PASSWORD_RESET_FAILED',
          target_type: 'USER',
          target_id: emailLower || 'unknown',
          old_values: null,
          new_values: { email: emailLower || 'empty', step: 'request', reason },
          status: 'FAILURE',
        })
      }
      const reqError = new Error(reason)
      reqError.statusCode = error?.statusCode ?? error?.status
      reqError.data = error?.data ?? error?.response?._data
      throw reqError
    }

    if (!response?.reset_token) {
      throw new TypeError('The backend password reset response is missing its reset token.')
    }

    const resolvedEmail = String(response.email || emailLower).trim().toLowerCase()
    const expiresInMinutes = Number(response.expires_in_minutes) || 15

    if (!response.audit_recorded && isAuthenticated.value) {
      const corrId = createCorrelationId()
      void recordTransaction({
        type: 'Password reset requested',
        actor: resolvedEmail,
        actorRole: 'Guest',
        actorEmail: resolvedEmail,
        description: `Requested a ${expiresInMinutes}-minute password reset token`,
        status: 'Success',
      })
      void logAudit({
        actor_username: resolvedEmail,
        actor_role: 'Unauthenticated',
        event_category: 'AUTHENTICATION',
        action: 'PASSWORD_RESET_REQUESTED',
        target_type: 'USER',
        target_id: resolvedEmail,
        old_values: null,
        new_values: { email: resolvedEmail, expiresInMinutes },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
    }

    return {
      email: resolvedEmail,
      resetToken: response.reset_token,
      expiresInMinutes,
      message: response.message || '',
      auditRecorded: Boolean(response.audit_recorded),
    }
  }

  async function resetPassword(payload) {
    const emailLower = String(payload?.email || '').trim().toLowerCase()
    let response
    try {
      response = await apiFetch('auth/reset-password', {
        method: 'POST',
        body: {
          token: String(payload?.token || '').trim(),
          newPassword: payload?.password,
          confirmPassword: payload?.confirmPassword,
        },
      })
    } catch (error) {
      const reason = resolveAuthErrorMessage(
        error,
        'Unable to reset your password. Please request a new reset token.'
      )
      if (isAuthenticated.value) {
        void logAudit({
          actor_username: emailLower || 'Unknown visitor',
          actor_role: 'Unauthenticated',
          event_category: 'AUTHENTICATION',
          action: 'PASSWORD_RESET_FAILED',
          target_type: 'USER',
          target_id: emailLower || 'reset-token',
          old_values: null,
          new_values: { step: 'reset', reason },
          status: 'FAILURE',
        })
      }
      const resetError = new Error(reason)
      resetError.statusCode = error?.statusCode ?? error?.status
      resetError.data = error?.data ?? error?.response?._data
      throw resetError
    }

    if (!response?.audit_recorded && isAuthenticated.value) {
      const resolvedEmail = String(response?.email || emailLower).trim().toLowerCase()
      const changedAt = new Date().toISOString()
      const corrId = createCorrelationId()

      void recordTransaction({
        type: 'Password reset',
        actor: resolvedEmail || 'Account holder',
        actorRole: 'Guest',
        actorEmail: resolvedEmail,
        description: `Completed password reset${resolvedEmail ? ` for ${resolvedEmail}` : ''}`,
        status: 'Success',
      })
      void logAudit({
        actor_username: resolvedEmail || 'Account holder',
        actor_role: 'Unauthenticated',
        event_category: 'AUTHENTICATION',
        action: 'PASSWORD_RESET_COMPLETED',
        target_type: 'USER',
        target_id: resolvedEmail || 'reset-token',
        old_values: null,
        new_values: { passwordChangedAt: changedAt },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
    }

    return response
  }

  return {
    user,
    users,
    isAuthenticated,
    initialize,
    login,
    signup,
    logout,
    requestPasswordReset,
    resetPassword,
    updateSessionUser,
    homeFor
  }
})
