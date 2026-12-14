import { apiFetch } from '~/utils/api'

export function ensureArray(value, label) {
  if (!Array.isArray(value)) {
    throw new TypeError(`The ${label} API response must be an array.`)
  }
  return value
}

export async function fetchTables(names) {
  const results = await Promise.all(names.map((name) => apiFetch(name)))
  const out = {}
  names.forEach((name, idx) => {
    out[name] = ensureArray(results[idx], name)
  })
  return out
}

const HONORIFIC_RE = /^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+(.+)$/i

export function splitInstructorName(fullName = '') {
  const clean = String(fullName || '').trim()
  const match = clean.match(HONORIFIC_RE)
  if (match) {
    return { title: match[1], name: match[2].trim() }
  }
  return { title: '', name: clean }
}

export function facultyDisplayName(f) {
  if (!f) return ''
  const title = String(f.title || '').trim()
  const name = String(f.name || '').trim()
  if (!title) return name
  if (name.toLowerCase().startsWith(title.toLowerCase())) return name
  return [title, name].filter(Boolean).join(' ').trim()
}

export function initialsOf(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'
}

export function formatDueLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function formatShortDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function formatFullDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export function toInstructorSubmissionStatus(status) {
  if (status === 'graded') return 'graded'
  if (['submitted', 'late', 'needs-revision'].includes(status)) return 'needs-review'
  return 'missing'
}

export function resolveStudentRecord(students, userId) {
  if (userId == null) return null
  const key = String(userId)
  return students.find((s) => String(s.userId) === key || String(s.id) === key) ?? null
}

export function resolveInstructorFacultyIds(authUser, faculty = []) {
  if (!authUser) return new Set()
  const uid = authUser.id != null ? String(authUser.id) : ''
  const emailLower = String(authUser.email || '').trim().toLowerCase()
  const ids = new Set()

  for (const f of faculty) {
    if (!f) continue
    if (uid && f.userId != null && String(f.userId) === uid) {
      ids.add(String(f.id))
    } else if (emailLower && f.email && String(f.email).trim().toLowerCase() === emailLower) {
      ids.add(String(f.id))
    }
  }
  return ids
}

export function filterInstructorCourses(courses, authUser, faculty = []) {
  const facIds = resolveInstructorFacultyIds(authUser, faculty)
  if (!facIds.size) return []
  return courses.filter((c) => c.facultyId != null && facIds.has(String(c.facultyId)))
}

export function pickInstructorCourse(courses, authUser, faculty = []) {
  const activeOwned = filterInstructorCourses(
    courses.filter((c) => !c.archived),
    authUser,
    faculty
  )
  if (activeOwned.length) {
    try {
      const savedId =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem('turnly_instructor_course_id')
          : null
      if (savedId != null && savedId !== '') {
        const savedMatch = activeOwned.find((c) => String(c.id) === String(savedId))
        if (savedMatch) return savedMatch
      }
    } catch {
      /* ignore storage errors */
    }
    return activeOwned.find((c) => c.section) ?? activeOwned[0]
  }
  const allOwned = filterInstructorCourses(courses, authUser, faculty)
  return allOwned[0] ?? null
}

export function formatCourseBanner(course, enrolledCount = 0) {
  if (!course) {
    return { id: null, code: '', title: '', term: '', section: '', students: 0 }
  }
  const section = course.section
    ? (String(course.section).toLowerCase().startsWith('section') ? course.section : `Section ${course.section}`)
    : 'Section A'
  return {
    id: course.id,
    code: course.code,
    title: course.name,
    term: course.semester || 'Fall 2026',
    section,
    students: enrolledCount
  }
}

export function pickFeedback(feedbackList, submissionId, preferredSource) {
  const matches = feedbackList.filter((f) => String(f.submissionId) === String(submissionId))
  if (!matches.length) return null
  return matches.find((f) => f.source === preferredSource) ?? matches[0]
}

export function nextAutoId(list = [], prefix = '', padLength = 0) {
  const rows = Array.isArray(list) ? list : []
  const existing = new Set(rows.map((item) => String(item?.id ?? '')))
  let max = 0
  const pattern = prefix ? new RegExp(`^${prefix}(\\d+)$`) : /^(\d+)$/

  for (const item of rows) {
    const match = String(item?.id ?? '').trim().match(pattern)
    if (!match) continue
    const num = Number(match[1])
    if (Number.isSafeInteger(num) && num < 1e9 && num > max) {
      max = num
    }
  }

  let next = max + 1
  const format = (n) => prefix + (padLength > 0 ? String(n).padStart(padLength, '0') : String(n))
  while (existing.has(format(next))) next += 1
  return format(next)
}

/**
 * Ensures an instructor user account has a corresponding record in the `faculty` JSON DB collection
 * so courses assigned via `course.facultyId` resolve across Admin, Instructor, and Student views.
 */
export async function ensureInstructorFacultyRecord(user, preloadedFaculty = null) {
  if (!user || user.id == null) return null
  const facultyList = Array.isArray(preloadedFaculty)
    ? preloadedFaculty
    : ensureArray(await apiFetch('faculty'), 'faculty')
  const list = facultyList

  const uidStr = String(user.id)
  const emailLower = String(user.email || '').trim().toLowerCase()

  const existing =
    list.find((f) => f?.userId != null && String(f.userId) === uidStr) ||
    (emailLower
      ? list.find((f) => f?.email && String(f.email).trim().toLowerCase() === emailLower)
      : null)

  if (existing) {
    if (String(existing.userId ?? '') !== uidStr) {
      throw new Error('A faculty profile with this email is linked to another user account.')
    }
    const patch = {}
    if (user.department && existing.department !== user.department) patch.department = user.department
    if (user.email && existing.email !== user.email) patch.email = user.email
    if (Object.keys(patch).length > 0) {
      const updated = await apiFetch(`faculty/${existing.id}`, {
        method: 'PATCH',
        body: patch,
      })
      return { ...existing, ...updated }
    }
    return existing
  }

  const body = {
    name: user.name || 'Instructor',
    department: user.department || null,
    email: user.email || null,
    userId: user.id,
  }
  return apiFetch('faculty', {
    method: 'POST',
    body,
  })
}
