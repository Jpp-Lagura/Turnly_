import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '~/stores/auth'
import {
  PERMISSIONS,
  getRolePermissions,
  hasPermission,
  usePermissions,
} from '~/utils/permissions'
import {
  STATUS_META,
  canSubmitAssignment,
  dueLabel,
  formatAssignmentDate,
  initials,
  isLate,
  resolveAssignmentStatus,
} from '~/utils/assignments-labels'

describe('permissions and assignment label utilities', () => {
  describe('role-based permissions', () => {
    it('grants all audit and activity log permissions to admin by default and none to student/instructor', () => {
      const adminPerms = getRolePermissions('  ADMIN ')
      expect(adminPerms).toContain(PERMISSIONS.AUDIT_LOGS_VIEW)
      expect(adminPerms).toContain(PERMISSIONS.AUDIT_LOGS_VERIFY)
      expect(adminPerms).toContain(PERMISSIONS.ACTIVITY_LOGS_MANAGE_RETENTION)

      expect(getRolePermissions('instructor')).toEqual([])
      expect(getRolePermissions('student')).toEqual([])
      expect(getRolePermissions('unknown')).toEqual([])
      expect(getRolePermissions(null)).toEqual([])
    })

    it('evaluates hasPermission for roles, explicit user permissions, wildcard, and edge cases', () => {
      expect(hasPermission(null, PERMISSIONS.AUDIT_LOGS_VIEW)).toBe(false)
      expect(hasPermission(null, '')).toBe(true)

      expect(hasPermission({ role: 'admin' }, PERMISSIONS.AUDIT_LOGS_EXPORT)).toBe(true)
      expect(hasPermission({ role: 'student' }, PERMISSIONS.AUDIT_LOGS_EXPORT)).toBe(false)

      const delegatedAuditor = {
        role: 'instructor',
        permissions: [PERMISSIONS.AUDIT_LOGS_VIEW],
      }
      expect(hasPermission(delegatedAuditor, PERMISSIONS.AUDIT_LOGS_VIEW)).toBe(true)
      expect(hasPermission(delegatedAuditor, PERMISSIONS.AUDIT_LOGS_EXPORT)).toBe(false)

      const superUser = { role: 'student', permissions: ['*'] }
      expect(hasPermission(superUser, PERMISSIONS.ACTIVITY_LOGS_MANAGE_RETENTION)).toBe(true)
    })

    it('reactively updates usePermissions() when auth.user changes', () => {
      const auth = useAuthStore()
      const perms = usePermissions()

      expect(perms.granted.value).toEqual([])
      expect(perms.can(PERMISSIONS.AUDIT_LOGS_VIEW)).toBe(false)

      auth.user = { id: 1, name: 'Admin', role: 'admin' }
      expect(perms.can(PERMISSIONS.AUDIT_LOGS_VIEW)).toBe(true)
      expect(perms.canAny([PERMISSIONS.AUDIT_LOGS_VERIFY, 'nonexistent.perm'])).toBe(true)

      auth.user = { id: 2, name: 'Student', role: 'student' }
      expect(perms.can(PERMISSIONS.AUDIT_LOGS_VIEW)).toBe(false)
      expect(perms.canAny([PERMISSIONS.AUDIT_LOGS_VIEW, PERMISSIONS.ACTIVITY_LOGS_EXPORT])).toBe(false)
    })
  })

  describe('assignments-labels', () => {
    const fixedNow = new Date('2026-10-10T12:00:00Z').getTime()

    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(fixedNow))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('preserves terminal/submitted statuses regardless of due date', () => {
      for (const status of ['submitted', 'graded', 'late', 'needs-revision']) {
        expect(resolveAssignmentStatus(status, '2026-10-01T00:00:00Z', fixedNow)).toBe(status)
      }
    })

    it('derives overdue, due-soon (<= 24h), and pending (> 24h) for unsubmitted work', () => {
      expect(resolveAssignmentStatus('pending', '2026-10-10T11:59:59Z', fixedNow)).toBe('overdue')
      expect(resolveAssignmentStatus('pending', '2026-10-11T06:00:00Z', fixedNow)).toBe('due-soon')
      expect(resolveAssignmentStatus('pending', '2026-10-15T12:00:00Z', fixedNow)).toBe('pending')
      expect(resolveAssignmentStatus('pending', null, fixedNow)).toBe('pending')
      expect(resolveAssignmentStatus('pending', 'invalid-date', fixedNow)).toBe('pending')
    })

    it('marks only unsubmitted or revision-requested statuses as submittable', () => {
      expect(canSubmitAssignment('pending')).toBe(true)
      expect(canSubmitAssignment('due-soon')).toBe(true)
      expect(canSubmitAssignment('overdue')).toBe(true)
      expect(canSubmitAssignment('needs-revision')).toBe(true)

      expect(canSubmitAssignment('submitted')).toBe(false)
      expect(canSubmitAssignment('late')).toBe(false)
      expect(canSubmitAssignment('graded')).toBe(false)
    })

    it('computes human-readable relative due labels', () => {
      expect(dueLabel('2026-10-09T12:00:00Z')).toBe('Overdue')
      expect(dueLabel('2026-10-10T12:00:00Z')).toBe('Due today')
      expect(dueLabel('2026-10-11T02:00:00Z')).toBe('Due tomorrow')
      expect(dueLabel('2026-10-13T12:00:00Z')).toBe('Due in 3 days')
    })

    it('formats assignment dates, extracts initials, and detects late submissions', () => {
      expect(formatAssignmentDate('')).toBe('-')
      expect(formatAssignmentDate('2026-10-15T15:00:00Z', { timeZone: 'UTC' })).toBe('Oct 15, 2026')

      expect(initials('Ada Maria Reyes')).toBe('AM')
      expect(initials('')).toBe('')

      expect(isLate({ status: 'late' })).toBe(true)
      expect(isLate({ submittedAt: '2026-10-11T01:00:00Z', dueDate: '2026-10-10T23:59:00Z' })).toBe(true)
      expect(isLate({ submittedAt: '2026-10-10T20:00:00Z', dueDate: '2026-10-10T23:59:00Z' })).toBe(false)
      expect(isLate({ submittedAt: null, dueDate: '2026-10-10T23:59:00Z' })).toBe(false)
      expect(STATUS_META['needs-revision'].label).toBe('Needs Revision')
    })
  })
})
