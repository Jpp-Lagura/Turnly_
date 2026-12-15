import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))
vi.mock('~/utils/transactions', () => ({
  capitalizeRole: (r) => {
    const val = String(r || '').trim().toLowerCase()
    return val ? val.charAt(0).toUpperCase() + val.slice(1) : ''
  },
  recordTransaction: vi.fn().mockResolvedValue(null),
}))
vi.mock('~/utils/activity-logs', () => ({
  createCorrelationId: () => 'TXN-TEST1234',
  logActivity: vi.fn().mockResolvedValue(null),
}))
vi.mock('~/utils/audit-logs', () => ({
  logAudit: vi.fn().mockResolvedValue(null),
}))

import { apiFetch } from '~/utils/api'
import { logAudit } from '~/utils/audit-logs'
import { useAuthStore } from '~/stores/auth'

const miaSession = {
  access_token: 'mia-token',
  user: { id: 2, name: 'Mia Santos', email: 'mia@school.test', role: 'student', studentId: '261-01234', status: 'Active' },
}
const adminSession = {
  access_token: 'admin-token',
  user: { id: 1, name: 'Site Admin', email: 'admin@example.com', role: 'admin', status: 'Active' },
}

describe('useAuthStore', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  describe('initialize and session persistence', () => {
    it('hydrates user from localStorage or sessionStorage and clears corrupted JSON', () => {
      localStorage.setItem('turnly_user', '{corrupt-json')
      const auth = useAuthStore()
      auth.initialize()
      expect(auth.user).toBeNull()
      expect(auth.isAuthenticated).toBe(false)
      expect(localStorage.getItem('turnly_user')).toBeNull()

      sessionStorage.setItem('turnly_user', JSON.stringify({ id: '2', name: 'Mia', role: 'student' }))
      sessionStorage.setItem('turnly_access_token', 'session-token')
      auth.initialize()
      expect(auth.isAuthenticated).toBe(true)
      expect(auth.user?.name).toBe('Mia')
    })
  })

  describe('login', () => {
    it('authenticates through the backend and persists the returned session according to the remember flag', async () => {
      apiFetch.mockResolvedValueOnce(miaSession).mockResolvedValueOnce(adminSession)
      const auth = useAuthStore()

      const safeUser = await auth.login({
        email: '  MIA@school.test ',
        password: 'Password123',
        remember: false,
      })

      expect(safeUser).not.toHaveProperty('password')
      expect(safeUser).toMatchObject({ id: 2, name: 'Mia Santos', role: 'student', status: 'Active' })
      expect(auth.isAuthenticated).toBe(true)
      expect(sessionStorage.getItem('turnly_user')).toBeTruthy()
      expect(sessionStorage.getItem('turnly_access_token')).toBe('mia-token')
      expect(localStorage.getItem('turnly_user')).toBeNull()
      expect(apiFetch).toHaveBeenNthCalledWith(1, 'auth/login', {
        method: 'POST',
        body: { email: 'mia@school.test', password: 'Password123' },
      })

      // With remember: true, persists to localStorage
      await auth.login({ email: 'admin', password: 'admin-password', remember: true })
      expect(JSON.parse(localStorage.getItem('turnly_user')).role).toBe('admin')
      expect(localStorage.getItem('turnly_access_token')).toBe('admin-token')
    })

    it('surfaces role-specific backend messages (Unauthorized vs Incorrect email or password) and records LOGIN_FAILED', async () => {
      const auth = useAuthStore()

      // Admin wrong password -> Unauthorized
      apiFetch.mockRejectedValueOnce({
        statusCode: 401,
        message: '[POST] "/api/auth/login": 401 Unauthorized',
        data: { message: 'Unauthorized' },
      })
      await expect(auth.login({ email: 'admin', password: 'wrong' }))
        .rejects.toThrow('Unauthorized')

      expect(logAudit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          action: 'LOGIN_FAILED',
          status: 'FAILURE',
          new_values: { identifier: 'admin', reason: 'Unauthorized' },
        })
      )

      // Instructor wrong password -> Unauthorized
      apiFetch.mockRejectedValueOnce({
        statusCode: 401,
        message: '[POST] "/api/auth/login": 401 Unauthorized',
        data: { message: 'Unauthorized' },
      })
      await expect(auth.login({ email: 'ada@school.test', password: 'wrong' }))
        .rejects.toThrow('Unauthorized')

      // Student wrong email or password -> Incorrect email or password
      apiFetch.mockRejectedValueOnce({
        statusCode: 401,
        message: '[POST] "/api/auth/login": 401 Unauthorized',
        data: { message: 'Incorrect email or password' },
      })
      await expect(auth.login({ email: 'mia@school.test', password: 'wrong' }))
        .rejects.toThrow('Incorrect email or password')

      expect(auth.isAuthenticated).toBe(false)
      expect(logAudit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          action: 'LOGIN_FAILED',
          status: 'FAILURE',
          new_values: { identifier: 'mia@school.test', reason: 'Incorrect email or password' },
        })
      )
    })

    it('rejects accounts without a valid workspace role and malformed API payloads', async () => {
      const auth = useAuthStore()

      apiFetch.mockResolvedValueOnce({
        access_token: 'invalid-role-token',
        user: { id: 3, name: 'Broken User', email: 'broken@school.test', role: 'guest' },
      })
      await expect(auth.login({ email: 'broken@school.test', password: 'Password123' }))
        .rejects.toThrow('does not have a valid role assigned')

      apiFetch.mockResolvedValueOnce({ notAnArray: true })
      await expect(auth.login({ email: 'mia@school.test', password: 'Password123' }))
        .rejects.toThrow(TypeError)
    })
  })

  describe('signup, logout, updateSessionUser, and homeFor', () => {
    it('registers a new student, prevents duplicate emails, links a students record, and logs USER_CREATED', async () => {
      apiFetch
        .mockRejectedValueOnce(new Error('This email is already registered.'))
        .mockResolvedValueOnce({
          access_token: 'leo-token',
          user: {
            id: 4,
            name: 'Leo Cruz',
            studentId: '261-54321',
            department: 'General',
            email: 'leo@school.test',
            role: 'student',
            status: 'Active',
          },
        })

      const auth = useAuthStore()

      await expect(
        auth.signup({
          role: 'student',
          name: 'Duplicate Mia',
          studentId: '261-99999',
          email: 'MIA@school.test',
          password: 'Password123',
        })
      ).rejects.toThrow('This email is already registered.')

      const created = await auth.signup({
        role: 'student',
        name: '  Leo Cruz ',
        studentId: ' 261-54321 ',
        department: 'Should be ignored for student',
        email: ' LEO@school.test ',
        password: 'Password123',
      })

      expect(created).not.toHaveProperty('password')
      expect(created).toMatchObject({
        id: 4,
        name: 'Leo Cruz',
        studentId: '261-54321',
        department: 'General',
        email: 'leo@school.test',
        role: 'student',
        status: 'Active',
      })
      expect(apiFetch).toHaveBeenNthCalledWith(2, 'auth/register', {
        method: 'POST',
        body: expect.objectContaining({
          role: 'student',
          name: 'Leo Cruz',
          studentId: '261-54321',
          email: 'leo@school.test',
          password: 'Password123',
        }),
      })
      expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'USER_CREATED' }))
    })

    it('updates session user in active storage, signs out cleanly, and maps role home routes', async () => {
      apiFetch.mockResolvedValue({})
      const auth = useAuthStore()
      auth.user = { id: '2', name: 'Mia Santos', email: 'mia@school.test', role: 'student' }
      localStorage.setItem('turnly_user', JSON.stringify(auth.user))

      auth.updateSessionUser({ name: 'Mia S. Cruz' })
      expect(auth.user.name).toBe('Mia S. Cruz')
      expect(JSON.parse(localStorage.getItem('turnly_user')).name).toBe('Mia S. Cruz')

      await auth.logout()
      expect(auth.user).toBeNull()
      expect(localStorage.getItem('turnly_user')).toBeNull()
      expect(localStorage.getItem('turnly_access_token')).toBeNull()
      expect(apiFetch).not.toHaveBeenCalled()

      expect(auth.homeFor('student')).toBe('/student/dashboard')
      expect(auth.homeFor('admin')).toBe('/admin/dashboard')
      expect(auth.homeFor('instructor')).toBe('/instructor/dashboard')
    })
  })

  describe('requestPasswordReset and resetPassword', () => {
    it('requests a reset token, completes password reset, and relies on authoritative backend audit_recorded logging when unauthenticated', async () => {
      const auth = useAuthStore()
      logAudit.mockClear()

      apiFetch.mockRejectedValueOnce({
        statusCode: 403,
        data: { message: 'Administrator passwords cannot be reset through self-service recovery.' },
      })
      await expect(auth.requestPasswordReset({ email: 'admin@turnly.com' })).rejects.toThrow(
        'Administrator passwords cannot be reset through self-service recovery.'
      )

      apiFetch.mockResolvedValueOnce({
        email: 'mia@school.test',
        reset_token: 'reset-jwt-123',
        expires_in_minutes: 15,
        message: 'Reset token generated.',
        audit_recorded: true,
      })
      const tokenRes = await auth.requestPasswordReset({ email: '  MIA@school.test ' })
      expect(tokenRes).toEqual({
        email: 'mia@school.test',
        resetToken: 'reset-jwt-123',
        expiresInMinutes: 15,
        message: 'Reset token generated.',
        auditRecorded: true,
      })
      expect(apiFetch).toHaveBeenLastCalledWith('auth/forgot-password', {
        method: 'POST',
        body: { email: 'mia@school.test' },
      })

      apiFetch.mockResolvedValueOnce({
        email: 'mia@school.test',
        message: 'Your password has been reset successfully. You can now log in.',
        audit_recorded: true,
      })
      await auth.resetPassword({
        email: 'mia@school.test',
        token: 'reset-jwt-123',
        password: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      })
      expect(apiFetch).toHaveBeenLastCalledWith('auth/reset-password', {
        method: 'POST',
        body: {
          token: 'reset-jwt-123',
          newPassword: 'NewPassword123',
          confirmPassword: 'NewPassword123',
        },
      })
      // Unauthenticated client skips redundant /api/audit_logs POST since backend recorded it directly
      expect(logAudit).not.toHaveBeenCalled()
    })
  })
})
