import { apiFetch } from '~/utils/api'
import { nextAutoId } from '~/utils/db'

const RETENTION_STORAGE_KEY = 'turnly:activity_logs:retention'
const DEFAULT_RETENTION = Object.freeze({
  retentionDays: 90,
  autoArchive: false,
})

const recentActivitySignatures = new Map()
let writeQueue = Promise.resolve()

export function normalizeRoleLabel(role) {
  const val = String(role || '').trim().toLowerCase()
  if (val === 'admin' || val === 'administrator') return 'Admin'
  if (val === 'instructor' || val === 'faculty') return 'Instructor'
  if (val === 'student') return 'Student'
  if (!val) return 'System'
  return val.charAt(0).toUpperCase() + val.slice(1)
}

export function createCorrelationId() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5)
  const rand = Math.floor(Math.random() * 9000 + 1000)
  return `TXN-${stamp}${rand}`
}

export function normalizeActivityRecord(raw = {}) {
  return {
    id: String(raw.id ?? ''),
    user_id: raw.user_id != null ? String(raw.user_id) : null,
    username: String(raw.username || 'Unknown user'),
    user_role: normalizeRoleLabel(raw.user_role),
    activity_type: String(raw.activity_type || 'USER_ACTION'),
    module: String(raw.module || 'Workspace'),
    action: String(raw.action || 'VIEW'),
    description: String(raw.description || ''),
    reference_id: raw.reference_id != null && raw.reference_id !== '' ? String(raw.reference_id) : null,
    timestamp: raw.timestamp || new Date().toISOString(),
    archived: Boolean(raw.archived),
    archived_at: raw.archived_at || null,
  }
}

/**
 * Fetches all activity records from the independent `activity_logs` JSON collection.
 * Safely handles empty or missing collections without crashing the UI.
 */
export async function fetchActivityLogs({ strict = false } = {}) {
  try {
    const data = await apiFetch('activity_logs')
    if (!Array.isArray(data)) {
      if (strict) throw new TypeError('The activity_logs collection did not return an array.')
      return []
    }
    return data
      .map(normalizeActivityRecord)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  } catch (err) {
    if (strict) {
      const status = err?.statusCode || err?.response?.status
      if (status === 404) return []
      throw err
    }
    return []
  }
}

/**
 * Persists an everyday user activity event to the independent `activity_logs` JSON collection.
 * Serialized to generate collision-free ACT-XXXX IDs and deduplicated against accidental rapid duplicates.
 */
export function logActivity({
  user = null,
  user_id = undefined,
  username = undefined,
  user_role = undefined,
  activity_type = 'USER_ACTION',
  module = 'Workspace',
  action = 'VIEW',
  description = '',
  reference_id = null,
  timestamp = null,
} = {}) {
  let resolvedUser = user
  if (!resolvedUser && typeof useAuthStore === 'function') {
    try {
      resolvedUser = useAuthStore()?.user ?? null
    } catch {
      resolvedUser = null
    }
  }

  const finalUserId = user_id !== undefined
    ? (user_id != null ? String(user_id) : null)
    : (resolvedUser?.id != null ? String(resolvedUser.id) : null)
  const finalUsername = String(username || resolvedUser?.name || resolvedUser?.email || 'System').trim()
  const finalRole = normalizeRoleLabel(user_role || resolvedUser?.role || 'System')
  const finalType = String(activity_type || 'USER_ACTION').trim().toUpperCase()
  const finalModule = String(module || 'Workspace').trim()
  const finalAction = String(action || 'VIEW').trim().toUpperCase()
  const finalDescription = String(description || `${finalAction} in ${finalModule}`).trim()
  const finalRef = reference_id != null && reference_id !== '' ? String(reference_id) : null

  // Deduplication guard within a 1500ms window
  const sig = `${finalUserId}|${finalModule}|${finalAction}|${finalRef}|${finalDescription}`
  const nowMs = Date.now()
  const prevMs = recentActivitySignatures.get(sig) || 0
  if (nowMs - prevMs < 1500) {
    return Promise.resolve(null)
  }
  recentActivitySignatures.set(sig, nowMs)
  if (recentActivitySignatures.size > 100) {
    const oldestKey = recentActivitySignatures.keys().next().value
    if (oldestKey) recentActivitySignatures.delete(oldestKey)
  }

  const run = async () => {
    try {
      const existing = await apiFetch('activity_logs').catch(() => [])
      const list = Array.isArray(existing) ? existing : []
      const id = nextAutoId(list, 'ACT-', 4)

      const record = {
        id,
        user_id: finalUserId,
        username: finalUsername,
        user_role: finalRole,
        activity_type: finalType,
        module: finalModule,
        action: finalAction,
        description: finalDescription,
        reference_id: finalRef,
        timestamp: timestamp || new Date().toISOString(),
        archived: false,
        archived_at: null,
      }

      return await apiFetch('activity_logs', {
        method: 'POST',
        body: record,
      })
    } catch {
      return null
    }
  }

  const task = writeQueue.then(run, run)
  writeQueue = task.then(() => {}, () => {})
  return task
}

export function getActivityRetentionSettings() {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_RETENTION }
  try {
    const raw = localStorage.getItem(RETENTION_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_RETENTION }
    const parsed = JSON.parse(raw)
    const days = Number(parsed?.retentionDays)
    return {
      retentionDays: Number.isFinite(days) && days >= 1 && days <= 3650 ? Math.round(days) : DEFAULT_RETENTION.retentionDays,
      autoArchive: Boolean(parsed?.autoArchive),
    }
  } catch {
    return { ...DEFAULT_RETENTION }
  }
}

export function saveActivityRetentionSettings(settings = {}) {
  const days = Number(settings.retentionDays)
  const clean = {
    retentionDays: Number.isFinite(days) && days >= 1 && days <= 3650 ? Math.round(days) : DEFAULT_RETENTION.retentionDays,
    autoArchive: Boolean(settings.autoArchive),
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RETENTION_STORAGE_KEY, JSON.stringify(clean))
    } catch {
      /* ignore quota errors */
    }
  }
  return clean
}

/**
 * Archives non-archived activity logs older than `retentionDays` in the JSON DB.
 */
export async function archiveActivityLogsOlderThan(retentionDays, records = null) {
  const days = Math.max(1, Number(retentionDays) || DEFAULT_RETENTION.retentionDays)
  const list = Array.isArray(records) ? records : await fetchActivityLogs()
  const cutoffMs = Date.now() - days * 86_400_000
  const archivedAt = new Date().toISOString()

  const targets = list.filter((item) => {
    if (item.archived) return false
    const ts = new Date(item.timestamp).getTime()
    return Number.isFinite(ts) && ts < cutoffMs
  })

  if (!targets.length) return { archivedCount: 0, failedCount: 0 }

  let archivedCount = 0
  let failedCount = 0
  for (const item of targets) {
    try {
      await apiFetch(`activity_logs/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: { archived: true, archived_at: archivedAt },
      })
      archivedCount += 1
    } catch {
      failedCount += 1
    }
  }
  return { archivedCount, failedCount }
}

export async function setActivityLogArchived(id, archived) {
  const archived_at = archived ? new Date().toISOString() : null
  return apiFetch(`activity_logs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { archived: Boolean(archived), archived_at },
  })
}

export async function purgeArchivedActivityLogs(records = null) {
  const list = Array.isArray(records) ? records : await fetchActivityLogs()
  const targets = list.filter((item) => item.archived)
  if (!targets.length) return { purgedCount: 0, failedCount: 0 }

  let purgedCount = 0
  let failedCount = 0
  for (const item of targets) {
    try {
      await apiFetch(`activity_logs/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
      purgedCount += 1
    } catch {
      failedCount += 1
    }
  }
  return { purgedCount, failedCount }
}
