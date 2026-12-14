import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useSettingsStore } from '~/stores/settings'
import {
  fetchTables,
  filterInstructorCourses,
  resolveStudentRecord,
  toInstructorSubmissionStatus,
} from '~/utils/db'
import { normalizeAssignmentRubric, sumRubricMax } from '~/utils/rubrics'

export type NotificationKind = 'assignment' | 'submission' | 'grade' | 'feedback' | 'announcement'
export type NotificationCategory = NotificationKind | 'all'

export type NotificationItem = Readonly<{
  id: string
  kind: NotificationKind
  title: string
  message: string
  date: string | null
  to: string
}>

const SEEN_STORAGE_PREFIX = 'turnly_seen_notifications:'

export function parseNotificationDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const str = String(value).trim()
  if (!str) return null
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T12:00:00` : str
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatNotificationDate(value: string | null | undefined): string {
  const date = parseNotificationDate(value)
  if (!date) return ''
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function sortNotifications(items: NotificationItem[]): NotificationItem[] {
  return [...items].sort(
    (a, b) =>
      (parseNotificationDate(b.date)?.getTime() ?? 0) -
      (parseNotificationDate(a.date)?.getTime() ?? 0)
  )
}

function mapAdminTransactionKind(typeValue: string): { kind: NotificationKind; to: string } {
  const lower = typeValue.toLowerCase()
  if (lower.includes('submission')) return { kind: 'submission', to: '/admin/transactions' }
  if (lower.includes('grade')) return { kind: 'grade', to: '/admin/transactions' }
  if (lower.includes('feedback')) return { kind: 'feedback', to: '/admin/transactions' }
  if (lower.includes('assign') || lower.includes('enroll') || lower.includes('course')) {
    return { kind: 'assignment', to: '/admin/transactions' }
  }
  if (lower.includes('user')) return { kind: 'announcement', to: '/admin/users' }
  if (lower.includes('setting')) return { kind: 'announcement', to: '/admin/settings' }
  return { kind: 'announcement', to: '/admin/auditlogs' }
}

export const useNotifications = defineStore('notifications', () => {
  const auth = useAuthStore()
  const settings = useSettingsStore()

  const notifications = ref<NotificationItem[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  const activeUserKey = ref('')
  const seenIds = ref<Set<string>>(new Set())

  const userRole = computed(() => String(auth.user?.role ?? '').trim().toLowerCase())

  function hydrateSeenForUser(uid: string | number | null | undefined) {
    const key = uid != null ? String(uid) : ''
    if (key === activeUserKey.value) return
    activeUserKey.value = key
    notifications.value = []
    loaded.value = false
    error.value = ''

    if (!key || typeof localStorage === 'undefined') {
      seenIds.value = new Set()
      return
    }
    try {
      const raw = localStorage.getItem(`${SEEN_STORAGE_PREFIX}${key}`)
      const parsed = raw ? JSON.parse(raw) : []
      seenIds.value = new Set(Array.isArray(parsed) ? parsed.map(String) : [])
    } catch {
      seenIds.value = new Set()
    }
  }

  function persistSeen() {
    if (!activeUserKey.value || typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(
        `${SEEN_STORAGE_PREFIX}${activeUserKey.value}`,
        JSON.stringify([...seenIds.value])
      )
    } catch {
      /* storage unavailable */
    }
  }

  const unreadIds = computed(() => {
    hydrateSeenForUser(auth.user?.id)
    const set = new Set<string>()
    for (const item of notifications.value) {
      if (!seenIds.value.has(item.id)) {
        set.add(item.id)
      }
    }
    return set
  })

  const unreadCount = computed(() => unreadIds.value.size)

  function isUnread(id: string): boolean {
    return unreadIds.value.has(id)
  }

  function markAllSeen() {
    hydrateSeenForUser(auth.user?.id)
    if (!notifications.value.length) return
    const next = new Set(seenIds.value)
    let changed = false
    for (const item of notifications.value) {
      if (!next.has(item.id)) {
        next.add(item.id)
        changed = true
      }
    }
    if (changed) {
      seenIds.value = next
      persistSeen()
    }
  }

  function markSeen(id: string) {
    hydrateSeenForUser(auth.user?.id)
    if (!id || seenIds.value.has(id)) return
    const next = new Set(seenIds.value)
    next.add(id)
    seenIds.value = next
    persistSeen()
  }

  async function buildStudentNotifications(): Promise<NotificationItem[]> {
    const { students, courses, enrollments, assignments, submissions, feedback } = await fetchTables([
      'students',
      'courses',
      'enrollments',
      'assignments',
      'submissions',
      'feedback',
    ])

    const userId = auth.user?.id
    if (userId == null) throw new Error('A signed-in user is required to load notifications.')

    const student = resolveStudentRecord(students, userId)
    if (!student) return []

    const prefs = settings.saved?.notifications ?? {}
    const allowAssignments = prefs.assignmentReminders !== false
    const allowGrades = prefs.gradePosted !== false
    const allowFeedback = prefs.instructorFeedback !== false

    const courseById = new Map((courses as any[]).map((c) => [String(c.id), c]))
    const assignmentById = new Map((assignments as any[]).map((a) => [String(a.id), a]))
    const enrolledCourseIds = new Set(
      (enrollments as any[])
        .filter(
          (e) =>
            String(e.studentId) === String(student.id) &&
            (!e.status || String(e.status).toLowerCase() === 'active')
        )
        .map((e) => String(e.courseId))
    )

    const mySubs = (submissions as any[]).filter((s) => String(s.studentId) === String(student.id))
    const subById = new Map(mySubs.map((s) => [String(s.id), s]))
    const subByAssignmentId = new Map(mySubs.map((s) => [String(s.assignmentId), s]))

    const items: NotificationItem[] = []

    // 1. Instructor -> Student: Published assignments in enrolled courses (NEVER notify students about their own submissions)
    if (allowAssignments) {
      for (const assignment of assignments as any[]) {
        if (!enrolledCourseIds.has(String(assignment.courseId))) continue
        const assignStatus = String(assignment.status ?? 'published').toLowerCase()
        if (assignStatus !== 'published') continue

        const course = courseById.get(String(assignment.courseId))
        if (course?.archived) continue
        const courseCode = course?.code || ''

        const sub = subByAssignmentId.get(String(assignment.id))
        const subStatus = String(sub?.status ?? '').toLowerCase()

        // Already submitted or graded -> do NOT emit self-submission notifications or upcoming reminders
        if (['submitted', 'late', 'graded'].includes(subStatus)) {
          continue
        }

        const dueLabel = assignment.dueDate ? `Due ${formatNotificationDate(assignment.dueDate)}` : ''

        if (subStatus === 'needs-revision') {
          items.push({
            id: `revision-${sub.id}`,
            kind: 'assignment',
            title: 'Revision requested',
            message: [assignment.title, courseCode, dueLabel].filter(Boolean).join(' · '),
            date: sub.submittedAt ?? assignment.createdAt ?? assignment.dueDate ?? null,
            to: '/student/assignments',
          })
          continue
        }

        const due = parseNotificationDate(assignment.dueDate ?? null)
        const overdue = due !== null && due.getTime() < Date.now()
        const postedAt = parseNotificationDate(assignment.createdAt ?? null)

        items.push({
          id: `assignment-${assignment.id}`,
          kind: 'assignment',
          title: overdue
            ? 'Assignment overdue'
            : postedAt
              ? 'New assignment posted'
              : 'Upcoming assignment',
          message: [assignment.title, courseCode, dueLabel].filter(Boolean).join(' · '),
          date: assignment.createdAt ?? assignment.dueDate ?? null,
          to: '/student/assignments',
        })
      }
    }

    // 2. Instructor -> Student: Grades posted
    if (allowGrades) {
      for (const sub of mySubs) {
        const subStatus = String(sub.status ?? '').toLowerCase()
        if (subStatus !== 'graded' || sub.score == null) continue
        const assignment = assignmentById.get(String(sub.assignmentId))
        if (!assignment) continue
        const course = courseById.get(String(assignment.courseId))
        const rubric = normalizeAssignmentRubric(assignment)
        const maxPoints = sumRubricMax(rubric) || (Number(assignment.maxPoints) || 100)
        items.push({
          id: `grade-${sub.id}-${sub.score}`,
          kind: 'grade',
          title: 'Grade posted',
          message: [assignment.title, course?.code || '', `${sub.score} / ${maxPoints}`]
            .filter(Boolean)
            .join(' · '),
          date: sub.gradedAt ?? sub.submittedAt ?? null,
          to: '/student/grades',
        })
      }
    }

    // 3. Instructor -> Student: Feedback posted
    if (allowFeedback) {
      const seenFeedbackSubmissions = new Set<string>()
      for (const fb of feedback as any[]) {
        const sub = subById.get(String(fb.submissionId))
        if (!sub || !String(fb.comment ?? '').trim()) continue
        const assignment = assignmentById.get(String(sub.assignmentId))
        if (!assignment) continue
        const course = courseById.get(String(assignment.courseId))
        seenFeedbackSubmissions.add(String(sub.id))
        items.push({
          id: `feedback-${fb.id}`,
          kind: 'feedback',
          title: 'Instructor feedback',
          message: [assignment.title, course?.code || '', String(fb.comment).trim()]
            .filter(Boolean)
            .join(' · '),
          date: fb.createdAt ?? sub.gradedAt ?? sub.submittedAt ?? null,
          to: '/student/submissions',
        })
      }

      for (const sub of mySubs) {
        if (seenFeedbackSubmissions.has(String(sub.id))) continue
        const subStatus = String(sub.status ?? '').toLowerCase()
        const directComment = String(sub.feedback ?? '').trim()
        if (subStatus !== 'graded' || !directComment) continue
        const assignment = assignmentById.get(String(sub.assignmentId))
        if (!assignment) continue
        const course = courseById.get(String(assignment.courseId))
        items.push({
          id: `grading-feedback-${sub.id}`,
          kind: 'feedback',
          title: 'Instructor feedback',
          message: [assignment.title, course?.code || '', directComment].filter(Boolean).join(' · '),
          date: sub.gradedAt ?? sub.submittedAt ?? null,
          to: '/student/grades',
        })
      }
    }

    return sortNotifications(items)
  }

  async function buildInstructorNotifications(): Promise<NotificationItem[]> {
    const { courses, assignments, submissions, students, faculty } = await fetchTables([
      'courses',
      'assignments',
      'submissions',
      'students',
      'faculty',
    ])

    const matchedCourses = filterInstructorCourses(courses, auth.user, faculty)
    const ownedCourses = matchedCourses.length > 0 ? matchedCourses : (courses as any[])
    const ownedCourseIds = new Set(ownedCourses.map((c: any) => String(c.id)))
    const courseById = new Map(ownedCourses.map((c: any) => [String(c.id), c]))
    const courseAssigns = ownedCourseIds.size
      ? (assignments as any[]).filter((a) => ownedCourseIds.has(String(a.courseId)))
      : []
    const assignById = new Map(courseAssigns.map((a: any) => [String(a.id), a]))
    const studentById = new Map((students as any[]).map((s) => [String(s.id), s.name]))

    const items: NotificationItem[] = []

    // Student -> Instructor ONLY: Student submissions awaiting instructor review
    // (Instructors are NEVER notified about assignments they created themselves)
    for (const sub of submissions as any[]) {
      if (!assignById.has(String(sub.assignmentId))) continue
      if (toInstructorSubmissionStatus(sub.status) !== 'needs-review') continue
      const assignment = assignById.get(String(sub.assignmentId))
      const course = assignment ? courseById.get(String(assignment.courseId)) : null
      const courseCode = course?.code ? ` · ${course.code}` : ''
      const rawStatus = String(sub.status ?? '').toLowerCase()
      const isLate = rawStatus === 'late'
      const studentName = studentById.get(String(sub.studentId)) ?? 'A student'

      items.push({
        id: `submission-${sub.id}-${sub.submittedAt ?? rawStatus}`,
        kind: 'submission',
        title: isLate ? 'Late submission needs review' : 'Submission needs review',
        message: `${studentName} submitted ${assignment?.title ?? 'an assignment'}${courseCode}.`,
        date: sub.submittedAt ?? null,
        to: '/instructor/submissions',
      })
    }

    return sortNotifications(items)
  }

  async function buildAdminNotifications(): Promise<NotificationItem[]> {
    const { transactions } = await fetchTables(['transactions'])

    const items: NotificationItem[] = (transactions as any[]).map((tx) => {
      const typeText = String(tx.type ?? 'System activity')
      const mapped = mapAdminTransactionKind(typeText)
      const summaryParts = [tx.actor || 'System', tx.description, tx.course].filter(Boolean)
      return {
        id: `tx-${tx.id}`,
        kind: mapped.kind,
        title: typeText,
        message: summaryParts.join(' · '),
        date: tx.time ?? null,
        to: mapped.to,
      }
    })

    return sortNotifications(items).slice(0, 40)
  }

  async function loadNotifications(options: { silent?: boolean } = {}) {
    hydrateSeenForUser(auth.user?.id)
    const silent = Boolean(options.silent)
    if (!silent) {
      loading.value = true
      error.value = ''
    }

    try {
      const role = userRole.value
      if (role === 'student') {
        notifications.value = await buildStudentNotifications()
      } else if (role === 'instructor') {
        notifications.value = await buildInstructorNotifications()
      } else if (role === 'admin') {
        notifications.value = await buildAdminNotifications()
      } else {
        notifications.value = []
      }
      loaded.value = true
    } catch (cause) {
      if (!silent) {
        console.error('Unable to load notifications.', cause)
        error.value = 'Notifications could not be loaded. Try again.'
      }
    } finally {
      if (!silent) {
        loading.value = false
      }
    }
  }

  return {
    notifications,
    loading,
    loaded,
    error,
    userRole,
    unreadCount,
    isUnread,
    markSeen,
    markAllSeen,
    loadNotifications,
  }
})
