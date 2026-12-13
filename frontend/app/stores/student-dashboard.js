import { ref, computed } from 'vue'
import { resolveAssignmentStatus } from '~/utils/assignments-labels'
import { submitStudentAssignment } from '~/utils/student-submission'
import {
  facultyDisplayName,
  fetchTables,
  pickFeedback,
  resolveStudentRecord,
} from '~/utils/db'

export const useStudentDashboardStore = defineStore('student-dashboard', () => {
  const auth = useAuthStore()

  const students = ref([])
  const enrollments = ref([])
  const courses = ref([])
  const assignments = ref([])
  const submissions = ref([])
  const feedbackList = ref([])
  const faculty = ref([])
  const loaded = ref(false)

  const activeTab = ref('all')
  const error = ref(null)

  const semester = computed(() => courses.value[0]?.semester || 'Fall 2026')

  // Only the logged-in student's assignments joined from normalized tables
  const rows = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    const student = resolveStudentRecord(students.value, uid)
    if (!student) return []

    const enrolledCourseIds = new Set(
      enrollments.value
        .filter((e) => String(e.studentId) === String(student.id))
        .map((e) => String(e.courseId))
    )
    const courseById = new Map(courses.value.map((c) => [String(c.id), c]))
    const facultyById = new Map(faculty.value.map((f) => [String(f.id), f]))
    const subByAssignmentId = new Map(
      submissions.value
        .filter((s) => String(s.studentId) === String(student.id))
        .map((s) => [String(s.assignmentId), s])
    )

    return assignments.value
      .filter((a) => enrolledCourseIds.has(String(a.courseId)))
      .map((a) => {
        const course = courseById.get(String(a.courseId))
        const sub = subByAssignmentId.get(String(a.id))
        const fb = sub ? pickFeedback(feedbackList.value, sub.id, 'assignments') : null
        const fac = fb ? facultyById.get(String(fb.facultyId)) : null
        const resolvedStatus = resolveAssignmentStatus(sub?.status || 'pending', a.dueDate)
        return {
          id: a.id,
          submissionId: sub?.id ?? null,
          userId: student.userId,
          title: a.title,
          courseId: a.courseId,
          courseCode: course?.code || '',
          courseName: course?.name || '',
          dueDate: a.dueDate,
          status: resolvedStatus,
          grade: sub?.score ?? null,
          maxGrade: a.maxPoints ?? 100,
          submittedAt: sub?.submittedAt ?? null,
          fileName: sub?.fileName ?? null,
          fileSize: sub?.fileSize ?? null,
          comment: sub?.note ?? null,
          feedback: fb
            ? {
                text: fb.comment,
                by: facultyDisplayName(fac) || 'Instructor',
                date: fb.createdAt,
              }
            : null,
          description: a.description,
          instructions: a.instructions ?? [],
          files: a.attachments ?? [],
        }
      })
  })

  const pending = computed(() =>
    rows.value.filter((item) => ['pending', 'overdue', 'due-soon', 'needs-revision'].includes(item.status))
  )
  const submitted = computed(() =>
    rows.value.filter((item) => ['submitted', 'late'].includes(item.status))
  )
  const graded = computed(() => rows.value.filter((item) => item.status === 'graded'))
  const completed = computed(() =>
    rows.value.filter((item) => ['submitted', 'late', 'graded'].includes(item.status))
  )

  const courseCount = computed(() => new Set(rows.value.map((item) => item.courseCode)).size)

  const averageGrade = computed(() => {
    if (!graded.value.length) return null
    const total = graded.value.reduce((sum, item) => sum + (item.grade / item.maxGrade) * 100, 0)
    return Math.round(total / graded.value.length)
  })

  const progress = computed(() =>
    rows.value.length ? Math.round((completed.value.length / rows.value.length) * 100) : 0
  )

  const overdueCount = computed(() => pending.value.filter((i) => i.status === 'overdue').length)
  const dueSoonCount = computed(() => pending.value.filter((i) => i.status === 'due-soon').length)

  const tabs = computed(() => [
    { key: 'all', label: 'All', count: rows.value.length },
    { key: 'pending', label: 'Pending', count: pending.value.length },
    { key: 'submitted', label: 'Submitted', count: submitted.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length },
  ])

  const filtered = computed(() => {
    if (activeTab.value === 'pending') return pending.value
    if (activeTab.value === 'submitted') return submitted.value
    if (activeTab.value === 'completed') return completed.value
    return rows.value
  })

  const recentFeedback = computed(() => graded.value.filter((item) => item.feedback))

  async function fetchAll(force = false) {
    if (loaded.value && !force) return
    error.value = null
    const tables = await fetchTables([
      'students',
      'enrollments',
      'courses',
      'assignments',
      'submissions',
      'feedback',
      'faculty',
    ])
    students.value = tables.students
    enrollments.value = tables.enrollments
    courses.value = tables.courses
    assignments.value = tables.assignments
    submissions.value = tables.submissions
    feedbackList.value = tables.feedback
    faculty.value = tables.faculty
    loaded.value = true
  }

  async function submit(id, fileOrName, comment = '') {
    error.value = null
    const file =
      fileOrName && typeof fileOrName === 'object'
        ? fileOrName
        : { name: String(fileOrName || ''), fileSize: '1.0 MB' }

    const outcome = await submitStudentAssignment({
      assignmentId: id,
      file,
      note: comment,
      authUser: auth.user,
      onAfterSave: async () => {
        await fetchAll(true)
      },
    })

    if (!outcome.ok) {
      error.value = outcome.message
    }
    return outcome
  }

  return {
    rows, activeTab, error, semester,
    pending, submitted, graded, completed,
    courseCount, averageGrade, progress, overdueCount, dueSoonCount,
    tabs, filtered, recentFeedback,
    submit, fetchAll,
  }
})
