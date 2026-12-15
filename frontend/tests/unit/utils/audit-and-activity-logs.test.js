import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))

import { apiFetch } from '~/utils/api'
import {
  archiveActivityLogsOlderThan,
  fetchActivityLogs,
  getActivityRetentionSettings,
  logActivity,
  normalizeActivityRecord,
  normalizeRoleLabel,
  purgeArchivedActivityLogs,
  saveActivityRetentionSettings,
} from '~/utils/activity-logs'
import {
  buildBeforeAfterRows,
  computeAuditDiff,
  computeAuditHash,
  fetchAuditLogs,
  isPasswordResetAuditEvent,
  logAudit,
  sanitizeAuditValues,
  verifyAuditChain,
} from '~/utils/audit-logs'
import {
  activityUnitsOf,
  bucketTransactions,
  buildSmoothSplinePath,
  capitalizeRole,
  detectDeviceLabel,
  isTransactionToday,
  recordTransaction,
  resolveEventLocation,
} from '~/utils/transactions'

describe('audit logs, activity logs, and transaction utilities', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  describe('audit-logs sanitization, diffing, and hash chain verification', () => {
    it('recursively strips credential fields while preserving allowed passwordChangedAt metadata', () => {
      const cleaned = sanitizeAuditValues({
        name: 'Mia Santos',
        password: 'plaintext-secret',
        apiKey: 'sk-123',
        passwordChangedAt: '2026-10-12T10:00:00Z',
        nested: {
          authToken: 'jwt-xyz',
          role: 'student',
        },
      })

      expect(cleaned).toEqual({
        name: 'Mia Santos',
        passwordChangedAt: '2026-10-12T10:00:00Z',
        nested: { role: 'student' },
      })
      expect(sanitizeAuditValues({ password: 'only-secret' })).toBeNull()
    })

    it('computes field-level diffs only for modified non-sensitive properties', () => {
      const unchanged = computeAuditDiff({ role: 'student', password: 'old' }, { role: 'student', password: 'new' })
      expect(unchanged).toEqual({ hasChanges: false, old_values: null, new_values: null })

      const changed = computeAuditDiff(
        { role: 'student', status: 'Active' },
        { role: 'instructor', status: 'Active' }
      )
      expect(changed).toEqual({
        hasChanges: true,
        old_values: { role: 'student' },
        new_values: { role: 'instructor' },
      })
    })

    it('builds categorized before/after comparison rows for UI inspection', () => {
      const rows = buildBeforeAfterRows(
        { status: 'Active', legacyCode: 'X1', dept: 'IT' },
        { status: 'Inactive', dept: 'IT', twoFactor: true }
      )
      const byField = Object.fromEntries(rows.map((r) => [r.field, r]))

      expect(byField.status.changeType).toBe('modified')
      expect(byField.legacyCode.changeType).toBe('removed')
      expect(byField.twoFactor).toMatchObject({ changeType: 'added', before: '—', after: 'true' })
      expect(byField.dept.changeType).toBe('unchanged')
    })

    it('appends chained SHA-256 audit records and detects tampering or broken links', async () => {
      const ledger = []
      apiFetch.mockImplementation(async (path, opts = {}) => {
        if (path === 'audit_logs' && !opts.method) return [...ledger]
        if (path === 'audit_logs' && opts.method === 'POST') {
          ledger.push(opts.body)
          return opts.body
        }
        return null
      })

      const first = await logAudit({
        actor: { id: 1, name: 'Admin', role: 'admin' },
        event_category: 'USER_MANAGEMENT',
        action: 'USER_CREATED',
        target_type: 'USER',
        target_id: '22',
        new_values: { email: 'new@school.test', password: 'must-be-stripped' },
        timestamp: '2026-10-12T08:00:00.000Z',
      })
      const second = await logAudit({
        actor: { id: 1, name: 'Admin', role: 'admin' },
        event_category: 'ACCESS_CONTROL',
        action: 'ROLE_UPDATED',
        target_type: 'USER',
        target_id: '22',
        old_values: { role: 'student' },
        new_values: { role: 'instructor' },
        timestamp: '2026-10-12T08:05:00.000Z',
      })

      expect(first.previous_hash).toBe('GENESIS')
      expect(first.new_values).toEqual({ email: 'new@school.test' })
      expect(second.previous_hash).toBe(first.integrity_hash)

      const cleanCheck = await verifyAuditChain(ledger)
      if (cleanCheck.supported) {
        expect(cleanCheck.validCount).toBe(2)
        expect(cleanCheck.brokenCount).toBe(0)

        // Tamper with the first record's target_id without updating its hash
        const tampered = [{ ...first, target_id: '999' }, { ...second }]
        const tamperedCheck = await verifyAuditChain(tampered)
        expect(tamperedCheck.brokenCount).toBe(1)
        expect(tamperedCheck.recordStatusMap[first.id].status).toBe('mismatch')

        // Break the second record's previous_hash link
        const brokenLink = [{ ...first }, { ...second, previous_hash: 'FORGED_HASH' }]
        const linkCheck = await verifyAuditChain(brokenLink)
        expect(linkCheck.brokenCount).toBeGreaterThanOrEqual(1)
        expect(linkCheck.recordStatusMap[second.id].status).toBe('mismatch')
      } else {
        expect(await computeAuditHash(first)).toBeNull()
      }
    })

    it('handles strict vs lenient errors in fetchAuditLogs', async () => {
      apiFetch.mockRejectedValueOnce({ statusCode: 404 })
      await expect(fetchAuditLogs({ strict: true })).resolves.toEqual([])

      apiFetch.mockRejectedValueOnce(new Error('500 Database Corrupt'))
      await expect(fetchAuditLogs({ strict: true })).rejects.toThrow('500 Database Corrupt')

      apiFetch.mockRejectedValueOnce(new Error('500 Database Corrupt'))
      await expect(fetchAuditLogs({ strict: false })).resolves.toEqual([])
    })
  })

  describe('activity-logs deduplication, retention, archiving, and purging', () => {
    it('normalizes role labels and raw activity records', () => {
      expect(normalizeRoleLabel('administrator')).toBe('Admin')
      expect(normalizeRoleLabel('faculty')).toBe('Instructor')
      expect(normalizeRoleLabel('')).toBe('System')

      const rec = normalizeActivityRecord({ id: 5, username: '', user_role: 'student' })
      expect(rec).toMatchObject({
        id: '5',
        username: 'Unknown user',
        user_role: 'Student',
        activity_type: 'USER_ACTION',
        archived: false,
      })
    })

    it('deduplicates identical activity events within the 1500ms window', async () => {
      apiFetch.mockImplementation(async (path, opts) => (opts?.method === 'POST' ? opts.body : []))

      const payload = {
        user: { id: 7, name: 'Mia', role: 'student' },
        module: 'Assignments',
        action: 'VIEW',
        description: 'Opened ERD assignment',
        reference_id: 'dedup-test-1',
      }

      const first = await logActivity(payload)
      const duplicate = await logActivity(payload)

      expect(first?.id).toBe('ACT-0001')
      expect(duplicate).toBeNull()
    })

    it('clamps retention settings between 1 and 3650 days and recovers from corrupt storage', () => {
      localStorage.setItem('turnly:activity_logs:retention', '{broken-json')
      expect(getActivityRetentionSettings()).toEqual({ retentionDays: 90, autoArchive: false })

      const outOfBounds = saveActivityRetentionSettings({ retentionDays: 99999, autoArchive: 1 })
      expect(outOfBounds).toEqual({ retentionDays: 90, autoArchive: true })

      const saved = saveActivityRetentionSettings({ retentionDays: 30.4, autoArchive: true })
      expect(saved).toEqual({ retentionDays: 30, autoArchive: true })
      expect(getActivityRetentionSettings()).toEqual({ retentionDays: 30, autoArchive: true })
    })

    it('archives expired non-archived logs and purges archived logs while counting partial failures', async () => {
      const nowMs = Date.now()
      const records = [
        { id: 'ACT-0001', archived: false, timestamp: new Date(nowMs - 45 * 86_400_000).toISOString() },
        { id: 'ACT-0002', archived: false, timestamp: new Date(nowMs - 40 * 86_400_000).toISOString() },
        { id: 'ACT-0003', archived: false, timestamp: new Date(nowMs - 2 * 86_400_000).toISOString() },
        { id: 'ACT-0004', archived: true, timestamp: new Date(nowMs - 60 * 86_400_000).toISOString() },
      ]

      apiFetch.mockImplementation(async (path) => {
        if (path.includes('ACT-0002')) throw new Error('Write locked')
        return {}
      })

      const archiveRes = await archiveActivityLogsOlderThan(30, records)
      expect(archiveRes).toEqual({ archivedCount: 1, failedCount: 1 })

      apiFetch.mockResolvedValue({})
      const purgeRes = await purgeArchivedActivityLogs(records)
      expect(purgeRes).toEqual({ purgedCount: 1, failedCount: 0 })
      expect(apiFetch).toHaveBeenCalledWith('activity_logs/ACT-0004', { method: 'DELETE' })
    })

    it('fetches and sorts activity logs newest-first', async () => {
      apiFetch.mockResolvedValue([
        { id: '1', timestamp: '2026-10-01T10:00:00Z' },
        { id: '2', timestamp: '2026-10-05T10:00:00Z' },
      ])
      const logs = await fetchActivityLogs()
      expect(logs.map((l) => l.id)).toEqual(['2', '1'])
    })
  })

  describe('transactions utilities', () => {
    it('infers workspace locations from explicit route or transaction type/role', () => {
      expect(capitalizeRole('  INSTRUCTOR ')).toBe('Instructor')
      expect(detectDeviceLabel()).toContain('·')

      expect(resolveEventLocation({ type: 'Failed sign-in', actorRole: 'Guest' })).toEqual({
        area: 'Authentication Portal',
        route: '/auth',
        context: '',
      })
      expect(resolveEventLocation({ type: 'Password reset', actorRole: 'Student' })).toEqual({
        area: 'Authentication Portal',
        route: '/auth',
        context: '',
      })
      expect(isPasswordResetAuditEvent({ action: 'PASSWORD_RESET_COMPLETED' })).toBe(true)
      expect(isPasswordResetAuditEvent({ action: 'PASSWORD_RESET_REQUESTED' })).toBe(true)
      expect(isPasswordResetAuditEvent({ action: 'ROLE_UPDATED' })).toBe(false)
      expect(resolveEventLocation({ type: 'Grade', actorRole: 'Instructor', course: 'IT202' })).toEqual({
        area: 'Instructor · Submissions',
        route: '/instructor/submissions',
        context: 'IT202',
      })
      expect(resolveEventLocation({ location: 'Custom Hub', route: '/admin/users' }).area).toBe('Custom Hub')
    })

    it('buckets transactions across Today, This Week, This Month, and This Year windows and generates SVG splines', async () => {
      const now = new Date('2026-10-12T14:30:00')
      const txs = [
        { time: '2026-10-12T10:15:00', activityCount: 3 },
        { time: '2026-10-10T09:00:00', timeline: [{}, {}] },
        { time: 'invalid-date', activityCount: 5 },
      ]

      expect(isTransactionToday(txs[0], now)).toBe(true)
      expect(isTransactionToday(txs[1], now)).toBe(false)
      expect(activityUnitsOf(txs[0])).toBe(3)
      expect(activityUnitsOf(txs[1])).toBe(2)

      const todayBuckets = bucketTransactions(txs, 'Today', now)
      expect(todayBuckets).toHaveLength(9)
      expect(todayBuckets.reduce((s, b) => s + b.activities, 0)).toBe(3)

      const weekBuckets = bucketTransactions(txs, 'This Week', now)
      expect(weekBuckets).toHaveLength(7)
      expect(weekBuckets.reduce((s, b) => s + b.count, 0)).toBe(2)

      expect(bucketTransactions(txs, 'This Month', now)).toHaveLength(8)
      expect(bucketTransactions(txs, 'This Year', now)).toHaveLength(9)

      expect(buildSmoothSplinePath([], 0, 100)).toBe('')
      expect(buildSmoothSplinePath([{ x: 10, y: 20 }], 0, 100)).toBe('M 10.0 20.0')
      expect(buildSmoothSplinePath([{ x: 0, y: 10 }, { x: 50, y: 90 }, { x: 100, y: 30 }], 0, 100)).toContain(' C ')

      apiFetch.mockRejectedValueOnce(new Error('offline'))
      await expect(recordTransaction({ type: 'Sign-in', actor: 'Mia' })).resolves.toBeNull()
    })
  })
})
