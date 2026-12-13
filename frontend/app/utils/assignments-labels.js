export const STATUS_META = {
  pending: {
    label: 'Pending',
    tone: 'tone-amber',
    badge: 'badge-amber',
  },
  overdue: {
    label: 'Overdue',
    tone: 'tone-red',
    badge: 'badge-red',
  },
  'due-soon': {
    label: 'Due Soon',
    tone: 'tone-orange',
    badge: 'badge-orange',
  },
  'needs-revision': {
    label: 'Needs Revision',
    tone: 'tone-amber',
    badge: 'badge-warn',
  },
  submitted: {
    label: 'Submitted',
    tone: 'tone-blue',
    badge: 'badge-blue',
  },
  late: {
    label: 'Submitted Late',
    tone: 'tone-orange',
    badge: 'badge-warn',
  },
  graded: {
    label: 'Graded',
    tone: 'tone-green',
    badge: 'badge-green',
  },
}

const DAY_MS = 86_400_000

export function resolveAssignmentStatus(status, dueDate, nowMs = Date.now()) {
  if (['submitted', 'graded', 'late', 'needs-revision'].includes(status)) {
    return status
  }
  if (!dueDate) return 'pending'
  const dueMs = new Date(dueDate).getTime()
  if (Number.isNaN(dueMs)) return 'pending'
  const diff = dueMs - nowMs
  if (diff < 0) return 'overdue'
  if (diff <= DAY_MS) return 'due-soon'
  return 'pending'
}

export function canSubmitAssignment(status) {
  return ['pending', 'due-soon', 'overdue', 'needs-revision'].includes(status)
}

export function formatAssignmentDate(date, options = {}) {
  if (!date) return '-'

  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
  })
}

export function dueLabel(date) {
  const now = new Date()
  const due = new Date(date)
  const difference = due.getTime() - now.getTime()

  if (difference < 0) return 'Overdue'

  const days = Math.ceil(difference / DAY_MS)

  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'

  return `Due in ${days} days`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function isLate(assignment) {
  if (assignment?.status === 'late') return true
  if (!assignment?.submittedAt || !assignment?.dueDate) {
    return false
  }

  return new Date(assignment.submittedAt) > new Date(assignment.dueDate)
}
