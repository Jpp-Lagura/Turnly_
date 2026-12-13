/**
 * Single source of truth for the academic terms offered across the app.
 * Keep this list in sync with the terms administrators can assign to courses so
 * student-facing views (grades, settings, course filters) never fall out of step.
 */
export const SEMESTERS = ['Spring 2026', 'Fall 2026', 'Spring 2027', 'Summer 2027']

export const DEFAULT_SEMESTER = 'Fall 2026'

const SEASON_ORDER = { spring: 0, summer: 1, fall: 2 }

/**
 * Sortable key for a semester label, e.g. "Fall 2026" -> 20262.
 * Unknown labels sort first so they never become the default term.
 */
export function semesterSortKey(semester) {
  const match = String(semester || '').trim().match(/^(spring|summer|fall)\s+(\d{4})$/i)
  if (!match) return Number.NEGATIVE_INFINITY
  return Number(match[2]) * 10 + SEASON_ORDER[match[1].toLowerCase()]
}

/** Unique, non-empty semester labels ordered newest first. */
export function sortSemesters(list = []) {
  return [...new Set(list.filter(Boolean))]
    .sort((a, b) => semesterSortKey(b) - semesterSortKey(a))
}

export function isSemester(value) {
  return SEMESTERS.includes(value)
}
