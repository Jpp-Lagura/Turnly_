import { apiFetch } from '~/utils/api'
import { nextAutoId } from '~/utils/db'
import { createCorrelationId, normalizeRoleLabel } from '~/utils/activity-logs'

const SENSITIVE_KEY_RE = /password|passwd|pwd|token|secret|credential|api[_-]?key|auth[_-]?header|session[_-]?key/i
const ALLOWED_METADATA_KEYS = new Set(['passwordChangedAt', 'password_changed_at'])

export const PASSWORD_RESET_AUDIT_ACTIONS = Object.freeze([
  'PASSWORD_RESET_COMPLETED',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_FAILED',
  'PASSWORD_CHANGED',
  'PASSWORD_CHANGE_FAILED',
])

const PASSWORD_RESET_ACTION_SET = new Set(PASSWORD_RESET_AUDIT_ACTIONS)

export function isPasswordResetAuditEvent(entry) {
  return PASSWORD_RESET_ACTION_SET.has(String(entry?.action || '').trim().toUpperCase())
}

let auditWriteQueue = Promise.resolve()

/**
 * Recursively strips any credential, password, token, or secret keys before
 * persisting values in `audit_logs`.
 */
export function sanitizeAuditValues(value) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValues(item))
  }
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (!ALLOWED_METADATA_KEYS.has(k) && SENSITIVE_KEY_RE.test(k)) continue
    if (v === undefined) continue
    out[k] = typeof v === 'object' && v !== null ? sanitizeAuditValues(v) : v
  }
  return Object.keys(out).length ? out : null
}

/**
 * Computes field-level before/after snapshots containing only keys that changed.
 * Sensitive keys are stripped prior to comparison.
 */
export function computeAuditDiff(beforeObj = {}, afterObj = {}) {
  const cleanBefore = sanitizeAuditValues(beforeObj) || {}
  const cleanAfter = sanitizeAuditValues(afterObj) || {}
  const keys = new Set([...Object.keys(cleanBefore), ...Object.keys(cleanAfter)])

  const old_values = {}
  const new_values = {}

  for (const key of keys) {
    const prev = cleanBefore[key] ?? null
    const next = cleanAfter[key] ?? null
    if (stableStringify(prev) !== stableStringify(next)) {
      old_values[key] = prev
      new_values[key] = next
    }
  }

  const hasChanges = Object.keys(old_values).length > 0
  return {
    hasChanges,
    old_values: hasChanges ? old_values : null,
    new_values: hasChanges ? new_values : null,
  }
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }
  const keys = Object.keys(value).sort()
  const entries = keys
    .filter((k) => value[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
  return `{${entries.join(',')}}`
}

export function canonicalizeAuditRecord(record = {}) {
  return stableStringify({
    id: record.id ?? null,
    event_id: record.event_id ?? null,
    actor_id: record.actor_id ?? null,
    actor_username: record.actor_username ?? null,
    actor_role: record.actor_role ?? null,
    event_category: record.event_category ?? null,
    action: record.action ?? null,
    target_type: record.target_type ?? null,
    target_id: record.target_id ?? null,
    old_values: record.old_values ?? null,
    new_values: record.new_values ?? null,
    status: record.status ?? null,
    ip_address: record.ip_address ?? null,
    correlation_id: record.correlation_id ?? null,
    timestamp: record.timestamp ?? null,
    previous_hash: record.previous_hash ?? null,
  })
}

export function isIntegrityCryptoSupported() {
  return typeof globalThis !== 'undefined' && Boolean(globalThis.crypto?.subtle?.digest)
}

/**
 * Computes a frontend SHA-256 hex digest over the canonical audit payload.
 * NOTE: Client-side hash chaining supports consistency checks only and is NOT
 * a tamper-proof server-side security guarantee.
 */
export async function computeAuditHash(record) {
  if (!isIntegrityCryptoSupported()) return null
  try {
    const encoded = new TextEncoder().encode(canonicalizeAuditRecord(record))
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  } catch {
    return null
  }
}

export function normalizeAuditRecord(raw = {}) {
  const statusVal = String(raw.status || 'SUCCESS').trim().toUpperCase()
  const normalizedStatus = statusVal === 'FAILURE' || statusVal === 'FAILED' ? 'FAILURE' : 'SUCCESS'

  return {
    id: String(raw.id ?? ''),
    event_id: String(raw.event_id || raw.id || ''),
    actor_id: raw.actor_id != null && raw.actor_id !== '' ? String(raw.actor_id) : null,
    actor_username: String(raw.actor_username || 'Unknown actor'),
    actor_role: raw.actor_role ? normalizeRoleLabel(raw.actor_role) : 'Unauthenticated',
    event_category: String(raw.event_category || 'ADMINISTRATIVE').toUpperCase(),
    action: String(raw.action || 'ADMIN_ACTION').toUpperCase(),
    target_type: String(raw.target_type || 'SYSTEM').toUpperCase(),
    target_id: raw.target_id != null && raw.target_id !== '' ? String(raw.target_id) : null,
    old_values: raw.old_values && typeof raw.old_values === 'object' ? raw.old_values : null,
    new_values: raw.new_values && typeof raw.new_values === 'object' ? raw.new_values : null,
    status: normalizedStatus,
    ip_address: raw.ip_address ? String(raw.ip_address) : null,
    correlation_id: raw.correlation_id ? String(raw.correlation_id) : null,
    timestamp: raw.timestamp || new Date().toISOString(),
    previous_hash: raw.previous_hash || null,
    integrity_hash: raw.integrity_hash || null,
  }
}

function nextEventId(list = []) {
  const existing = new Set(list.map((item) => String(item?.event_id ?? '')))
  let max = 0
  for (const item of list) {
    const m = String(item?.event_id ?? '').trim().match(/^EVT-(\d+)$/)
    if (!m) continue
    const num = Number(m[1])
    if (Number.isSafeInteger(num) && num > max) max = num
  }
  let next = max + 1
  const fmt = (n) => `EVT-${String(n).padStart(4, '0')}`
  while (existing.has(fmt(next))) next += 1
  return fmt(next)
}

function sortChronologicalAsc(records = []) {
  return [...records].sort((a, b) => {
    const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    if (diff !== 0) return diff
    return String(a.id).localeCompare(String(b.id))
  })
}

/**
 * Fetches all audit records from the independent `audit_logs` JSON collection.
 * Safely handles missing/empty collections.
 */
export async function fetchAuditLogs({ strict = false } = {}) {
  try {
    const data = await apiFetch('audit_logs')
    if (!Array.isArray(data)) {
      if (strict) throw new TypeError('The audit_logs collection did not return an array.')
      return []
    }
    return data
      .map(normalizeAuditRecord)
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
 * Appends a structured sensitive/security event to the independent `audit_logs` JSON collection.
 * Automatically sanitizes credentials, links `previous_hash`, and computes client-side SHA-256 `integrity_hash`.
 */
export function logAudit({
  actor = null,
  actor_id = undefined,
  actor_username = undefined,
  actor_role = undefined,
  event_category = 'ADMINISTRATIVE',
  action = 'ADMIN_ACTION',
  target_type = 'SYSTEM',
  target_id = null,
  old_values = null,
  new_values = null,
  status = 'SUCCESS',
  ip_address = null,
  correlation_id = null,
  timestamp = null,
} = {}) {
  let resolvedActor = actor
  if (!resolvedActor && typeof useAuthStore === 'function') {
    try {
      resolvedActor = useAuthStore()?.user ?? null
    } catch {
      resolvedActor = null
    }
  }

  const finalActorId = actor_id !== undefined
    ? (actor_id != null && actor_id !== '' ? String(actor_id) : null)
    : (resolvedActor?.id != null ? String(resolvedActor.id) : null)
  const finalActorName = String(actor_username || resolvedActor?.name || resolvedActor?.email || 'System').trim()
  const finalActorRole = actor_role
    ? normalizeRoleLabel(actor_role)
    : (resolvedActor?.role ? normalizeRoleLabel(resolvedActor.role) : 'Unauthenticated')

  const finalStatus = String(status || 'SUCCESS').trim().toUpperCase() === 'FAILURE' ? 'FAILURE' : 'SUCCESS'
  const cleanOld = sanitizeAuditValues(old_values)
  const cleanNew = sanitizeAuditValues(new_values)
  const finalCorrelation = correlation_id || createCorrelationId()
  // Never fabricate IP addresses on the client — only store if genuinely provided
  const finalIp = ip_address && typeof ip_address === 'string' && ip_address.trim() ? ip_address.trim() : null

  const run = async () => {
    try {
      const existing = await apiFetch('audit_logs').catch(() => [])
      const list = Array.isArray(existing) ? existing : []
      const id = nextAutoId(list, 'AUD-', 4)
      const event_id = nextEventId(list)

      const ordered = sortChronologicalAsc(list.map(normalizeAuditRecord))
      const latest = ordered[ordered.length - 1]
      const previous_hash = latest ? (latest.integrity_hash || 'UNHASHED_PREVIOUS') : 'GENESIS'

      const baseRecord = {
        id,
        event_id,
        actor_id: finalActorId,
        actor_username: finalActorName,
        actor_role: finalActorRole,
        event_category: String(event_category || 'ADMINISTRATIVE').trim().toUpperCase(),
        action: String(action || 'ADMIN_ACTION').trim().toUpperCase(),
        target_type: String(target_type || 'SYSTEM').trim().toUpperCase(),
        target_id: target_id != null && target_id !== '' ? String(target_id) : null,
        old_values: cleanOld,
        new_values: cleanNew,
        status: finalStatus,
        ip_address: finalIp,
        correlation_id: finalCorrelation,
        timestamp: timestamp || new Date().toISOString(),
        previous_hash,
      }

      const integrity_hash = await computeAuditHash(baseRecord)
      const record = {
        ...baseRecord,
        integrity_hash,
      }

      return await apiFetch('audit_logs', {
        method: 'POST',
        body: record,
      })
    } catch {
      return null
    }
  }

  const task = auditWriteQueue.then(run, run)
  auditWriteQueue = task.then(() => {}, () => {})
  return task
}

/**
 * Verifies the SHA-256 hash chain across all audit records in chronological order.
 * Detects modified fields, missing hashes, or broken previous_hash links.
 */
export async function verifyAuditChain(records = []) {
  const supported = isIntegrityCryptoSupported()
  const ordered = sortChronologicalAsc((Array.isArray(records) ? records : []).map(normalizeAuditRecord))
  const issues = []
  const recordStatusMap = {}

  if (!supported) {
    for (const rec of ordered) {
      recordStatusMap[rec.id] = { status: 'unsupported', reason: 'Web Crypto API unavailable in this browser context.' }
    }
    return {
      supported: false,
      checked: ordered.length,
      validCount: 0,
      brokenCount: 0,
      unhashedCount: ordered.length,
      verifiedAt: new Date().toISOString(),
      issues,
      recordStatusMap,
    }
  }

  let validCount = 0
  let brokenCount = 0
  let unhashedCount = 0
  let expectedPrev = 'GENESIS'

  for (let i = 0; i < ordered.length; i += 1) {
    const rec = ordered[i]
    const rowProblems = []

    if (!rec.integrity_hash) {
      unhashedCount += 1
      rowProblems.push('Missing integrity_hash digest')
    } else {
      const recomputed = await computeAuditHash(rec)
      if (recomputed !== rec.integrity_hash) {
        rowProblems.push('Record content does not match stored integrity_hash (possible edit or corruption)')
      }
    }

    if (rec.previous_hash !== expectedPrev) {
      rowProblems.push(
        i === 0
          ? `Expected first record previous_hash to be "GENESIS", found "${rec.previous_hash || 'null'}"`
          : 'previous_hash does not match preceding audit record (chain link mismatch or removed record)'
      )
    }

    if (rowProblems.length) {
      brokenCount += 1
      const reason = rowProblems.join('; ')
      issues.push({
        id: rec.id,
        event_id: rec.event_id,
        timestamp: rec.timestamp,
        reason,
      })
      recordStatusMap[rec.id] = { status: 'mismatch', reason }
    } else {
      validCount += 1
      recordStatusMap[rec.id] = { status: 'verified', reason: 'Hash and chain link match' }
    }

    expectedPrev = rec.integrity_hash || 'UNHASHED_PREVIOUS'
  }

  return {
    supported: true,
    checked: ordered.length,
    validCount,
    brokenCount,
    unhashedCount,
    verifiedAt: new Date().toISOString(),
    issues,
    recordStatusMap,
  }
}

/**
 * Builds structured field-level before/after rows for UI comparison modals.
 */
export function buildBeforeAfterRows(oldValues, newValues) {
  const before = oldValues && typeof oldValues === 'object' ? oldValues : {}
  const after = newValues && typeof newValues === 'object' ? newValues : {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]

  return keys.map((key) => {
    const hasBefore = Object.prototype.hasOwnProperty.call(before, key)
    const hasAfter = Object.prototype.hasOwnProperty.call(after, key)
    const oldVal = hasBefore ? before[key] : undefined
    const newVal = hasAfter ? after[key] : undefined

    let changeType = 'unchanged'
    if (!hasBefore && hasAfter) changeType = 'added'
    else if (hasBefore && !hasAfter) changeType = 'removed'
    else if (stableStringify(oldVal) !== stableStringify(newVal)) changeType = 'modified'

    return {
      field: key,
      before: formatAuditFieldValue(oldVal),
      after: formatAuditFieldValue(newVal),
      changeType,
    }
  })
}

export function formatAuditFieldValue(val) {
  if (val === undefined) return '—'
  if (val === null) return 'null'
  if (typeof val === 'boolean') return val ? 'true' : 'false'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}
