import { apiFetch } from '~/utils/api'

export function capitalizeRole(role) {
  const val = String(role || '').trim().toLowerCase()
  if (!val) return ''
  return val.charAt(0).toUpperCase() + val.slice(1)
}

export function detectDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Web Workspace'
  const ua = navigator.userAgent || ''
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser'
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : 'Web'
  return `${browser} · ${os}`
}

export function detectRoutePath() {
  if (typeof window === 'undefined') return ''
  return window.location?.pathname || ''
}

/**
 * Resolves a human-readable "where" location for an audit or activity record,
 * working for both newly recorded events and older records without a stored route.
 */
export function resolveEventLocation(tx = {}) {
  const route = String(tx.route || '').trim()
  const course = String(tx.course || '').trim()
  const explicit = String(tx.location || '').trim()

  if (explicit) {
    return {
      area: explicit,
      route: route || inferRouteFromRecord(tx),
      context: course,
    }
  }

  const inferredRoute = route || inferRouteFromRecord(tx)
  const area = labelForRoute(inferredRoute, tx.type)
  return {
    area,
    route: inferredRoute,
    context: course,
  }
}

function inferRouteFromRecord(tx = {}) {
  const type = String(tx.type || '').toLowerCase()
  const role = String(tx.actorRole || '').toLowerCase()
  if (
    type.includes('sign-in') ||
    type.includes('sign-out') ||
    type.includes('password reset')
  ) {
    return '/auth'
  }
  if (type.includes('user management')) return '/admin/users'
  if (type.includes('setting')) {
    if (role === 'admin') return '/admin/settings'
    if (role === 'instructor') return '/instructor/settings'
    return '/student/settings'
  }
  if (type.includes('enrollment')) return '/instructor/mycourses'
  if (type.includes('grade')) return '/instructor/submissions'
  if (type.includes('submission')) return '/student/assignments'
  if (role === 'admin') return '/admin/dashboard'
  if (role === 'instructor') return '/instructor/dashboard'
  if (role === 'student') return '/student/dashboard'
  return '/'
}

function labelForRoute(route, type = '') {
  const path = String(route || '').toLowerCase()
  if (path.startsWith('/auth')) return 'Authentication Portal'
  if (path.startsWith('/admin/users')) return 'Admin · User Management'
  if (path.startsWith('/admin/departments')) return 'Admin · Departments'
  if (path.startsWith('/admin/transactions')) return 'Admin · Activity Logs'
  if (path.startsWith('/admin/auditlogs')) return 'Admin · Audit Logs'
  if (path.startsWith('/admin/reports')) return 'Admin · Reports & Analytics'
  if (path.startsWith('/admin/settings')) return 'Admin · Settings'
  if (path.startsWith('/admin')) return 'Admin Workspace'
  if (path.startsWith('/instructor/submissions')) return 'Instructor · Submissions'
  if (path.startsWith('/instructor/gradebook')) return 'Instructor · GradeBook'
  if (path.startsWith('/instructor/mycourses')) return 'Instructor · My Courses'
  if (path.startsWith('/instructor/assignments')) return 'Instructor · Assignments'
  if (path.startsWith('/instructor/settings')) return 'Instructor · Settings'
  if (path.startsWith('/instructor')) return 'Instructor Workspace'
  if (path.startsWith('/student/assignments')) return 'Student · Assignments'
  if (path.startsWith('/student/submissions')) return 'Student · Submissions'
  if (path.startsWith('/student/courses')) return 'Student · Courses'
  if (path.startsWith('/student/grades')) return 'Student · Grades'
  if (path.startsWith('/student/settings')) return 'Student · Settings'
  if (path.startsWith('/student')) return 'Student Workspace'
  return type ? `${type} Module` : 'Turnly Workspace'
}

/**
 * Persists a dynamic audit/activity transaction record to `/api/transactions`.
 * Errors are swallowed so logging never blocks the primary user flow.
 */
export async function recordTransaction({
  type,
  actor,
  actorRole = '',
  actorEmail = '',
  userId = null,
  description = '',
  status = 'Success',
  course = null,
  route = '',
  location = '',
  device = '',
  ip = '127.0.0.1',
  timeline = [],
} = {}) {
  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const resolvedActor = actor || 'System'
  const resolvedRoute = route || detectRoutePath() || inferRouteFromRecord({ type, actorRole })
  const resolvedLocation = location || labelForRoute(resolvedRoute, type)
  const steps = Array.isArray(timeline) && timeline.length
    ? timeline.map((step, idx) => ({
        id: step.id || `ev-${idx + 1}`,
        time: step.time || new Date(now + idx * 1000).toISOString(),
        title: step.title || type || 'Activity',
        detail: step.detail || description || '',
        actor: step.actor || resolvedActor,
        status: step.status || status,
      }))
    : [
        {
          id: 'ev-1',
          time: nowIso,
          title: type || 'Activity',
          detail: description || type || '',
          actor: resolvedActor,
          status,
        },
      ]

  const payload = {
    id: `ACT-${String(now).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
    time: nowIso,
    type: type || 'Activity',
    actor: resolvedActor,
    actorRole,
    actorEmail,
    userId,
    description: description || type || '',
    activityCount: steps.length,
    status,
    course,
    route: resolvedRoute,
    location: resolvedLocation,
    device: device || detectDeviceLabel(),
    ip,
    timeline: steps,
  }

  return apiFetch('transactions', {
    method: 'POST',
    body: payload,
  }).catch(() => null)
}

export function localDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function txDateOf(t) {
  const d = new Date(t?.time || t?.createdAt || '')
  return Number.isNaN(d.getTime()) ? null : d
}

export function isTransactionToday(t, now = new Date()) {
  const d = txDateOf(t)
  return Boolean(d) && localDateKey(d) === localDateKey(now)
}

export function activityUnitsOf(t) {
  const n = Number(t?.activityCount)
  if (Number.isFinite(n) && n > 0) return n
  return Array.isArray(t?.timeline) && t.timeline.length ? t.timeline.length : 1
}

export function bucketTransactions(transactions = [], period = 'This Week', now = new Date()) {
  const list = Array.isArray(transactions) ? transactions : []

  if (period === 'Today') {
    const todayKey = localDateKey(now)
    const labels = ['6 AM', '8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM', '10 PM']
    const items = labels.map((label) => ({ label, count: 0, activities: 0 }))
    for (const t of list) {
      const d = txDateOf(t)
      if (!d || localDateKey(d) !== todayKey) continue
      const idx = Math.min(8, Math.max(0, Math.floor((d.getHours() - 6) / 2)))
      items[idx].count += 1
      items[idx].activities += activityUnitsOf(t)
    }
    return items
  }

  if (period === 'This Month') {
    const bucketCount = 8
    const spanDays = 32
    const stepDays = 4
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startMs = todayMid - (spanDays - 1) * 86_400_000
    const items = Array.from({ length: bucketCount }, (_, i) => {
      const d = new Date(startMs + i * stepDays * 86_400_000)
      return {
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        start: d.getTime(),
        end: d.getTime() + stepDays * 86_400_000,
        count: 0,
        activities: 0,
      }
    })
    for (const t of list) {
      const d = txDateOf(t)
      if (!d) continue
      const ms = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const hit = items.find((b) => ms >= b.start && ms < b.end)
      if (hit) {
        hit.count += 1
        hit.activities += activityUnitsOf(t)
      }
    }
    return items
  }

  if (period === 'This Year') {
    const items = []
    for (let offset = 8; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
      items.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        count: 0,
        activities: 0,
      })
    }
    for (const t of list) {
      const d = txDateOf(t)
      if (!d) continue
      const hit = items.find((b) => b.year === d.getFullYear() && b.month === d.getMonth())
      if (hit) {
        hit.count += 1
        hit.activities += activityUnitsOf(t)
      }
    }
    return items
  }

  // Default: This Week (last 7 days ending today)
  const items = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    items.push({
      key: localDateKey(d),
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: 0,
      activities: 0,
    })
  }
  for (const t of list) {
    const d = txDateOf(t)
    if (!d) continue
    const hit = items.find((b) => b.key === localDateKey(d))
    if (hit) {
      hit.count += 1
      hit.activities += activityUnitsOf(t)
    }
  }
  return items
}

export function buildSmoothSplinePath(pts, minY, maxY) {
  if (!pts.length) return ''
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  const clampY = (y) => Math.min(maxY, Math.max(minY, y))
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6)
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6)
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}
