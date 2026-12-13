import { computed } from 'vue'

/**
 * Frontend role-based permission constants for Turnly UI modules.
 *
 * IMPORTANT: Frontend permissions only control interface visibility and
 * client-side actions. They are NOT a security boundary against direct
 * browser inspection or direct modification of local JSON DB files.
 */
export const PERMISSIONS = Object.freeze({
  ACTIVITY_LOGS_VIEW: 'activity_logs.view',
  ACTIVITY_LOGS_EXPORT: 'activity_logs.export',
  ACTIVITY_LOGS_MANAGE_RETENTION: 'activity_logs.manage_retention',
  AUDIT_LOGS_VIEW: 'audit_logs.view',
  AUDIT_LOGS_EXPORT: 'audit_logs.export',
  AUDIT_LOGS_VERIFY: 'audit_logs.verify',
})

export const ROLE_PERMISSIONS = Object.freeze({
  admin: [
    PERMISSIONS.ACTIVITY_LOGS_VIEW,
    PERMISSIONS.ACTIVITY_LOGS_EXPORT,
    PERMISSIONS.ACTIVITY_LOGS_MANAGE_RETENTION,
    PERMISSIONS.AUDIT_LOGS_VIEW,
    PERMISSIONS.AUDIT_LOGS_EXPORT,
    PERMISSIONS.AUDIT_LOGS_VERIFY,
  ],
  instructor: [],
  student: [],
})

export function getRolePermissions(role) {
  const normalized = String(role || '').trim().toLowerCase()
  return ROLE_PERMISSIONS[normalized] ? [...ROLE_PERMISSIONS[normalized]] : []
}

export function hasPermission(user, permission) {
  if (!permission) return true
  if (!user) return false

  // Support optional explicit per-user permissions array if stored on the user record
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permission) || user.permissions.includes('*')
  }

  return getRolePermissions(user.role).includes(permission)
}

export function usePermissions() {
  const auth = useAuthStore()

  const granted = computed(() => {
    const u = auth.user
    if (!u) return []
    if (Array.isArray(u.permissions)) return [...u.permissions]
    return getRolePermissions(u.role)
  })

  function can(permission) {
    return hasPermission(auth.user, permission)
  }

  function canAny(permissions = []) {
    return permissions.some((p) => hasPermission(auth.user, p))
  }

  return {
    PERMISSIONS,
    granted,
    can,
    canAny,
  }
}
