import { ref, computed } from 'vue'
import { useStudentDashboardStore } from '~/stores/student-dashboard'
import { canSubmitAssignment, resolveAssignmentStatus } from '~/utils/assignments-labels'
import { facultyDisplayName, fetchTables, resolveStudentRecord } from '~/utils/db'
import { normalizeAssignmentRubric } from '~/utils/rubrics'

export const useCoursesStore = defineStore('courses', () => {
  const auth = useAuthStore()
  const dash = useStudentDashboardStore()

  const semester = ref('')
  const allCourses = ref([])
  const enrollments = ref([])
  const students = ref([])
  const faculty = ref([])
  const assignments = ref([])
  const submissions = ref([])
  const loaded = ref(false)

  const search = ref('')
  const filter = ref('all') // 'all' | 'in-progress' | 'completed'

  async function load(force = false) {
    if (loaded.value && !force) return
    const [tables] = await Promise.all([
      fetchTables(['courses', 'enrollments', 'students', 'faculty', 'assignments', 'submissions']),
      dash.fetchAll(force),
    ])
    allCourses.value = tables.courses.map((course) => ({ ...course }))
    enrollments.value = tables.enrollments
    students.value = tables.students
    faculty.value = tables.faculty
    assignments.value = tables.assignments
    submissions.value = tables.submissions
    semester.value = dash.semester || tables.courses[0]?.semester || 'Fall 2026'
    loaded.value = true
  }

  // Only this student's courses, plus derived fields
  const enrolled = computed(() => {
    const uid = auth.user?.id
    if (uid == null) return []
    const student = resolveStudentRecord(students.value, uid)
    if (!student) return []

    const enrolledIds = new Set(
      enrollments.value
        .filter((e) => String(e.studentId) === String(student.id))
        .map((e) => String(e.courseId))
    )
    const facultyById = new Map(faculty.value.map((f) => [String(f.id), f]))
    const subByAssignId = new Map(
      submissions.value
        .filter((s) => String(s.studentId) === String(student.id))
        .map((s) => [String(s.assignmentId), s])
    )

    return allCourses.value
      .filter((c) => enrolledIds.has(String(c.id)))
      .map((c) => {
        const fac = facultyById.get(String(c.facultyId))
        const courseAssignments = assignments.value
          .filter((a) => String(a.courseId) === String(c.id))
          .sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')))
          .map((a) => {
            const sub = subByAssignId.get(String(a.id))
            const rubric = normalizeAssignmentRubric(a)
            const resolvedStatus = resolveAssignmentStatus(sub?.status || 'pending', a.dueDate)
            return {
              id: a.id,
              title: a.title,
              courseId: c.id,
              courseCode: c.code,
              courseName: c.name,
              description: a.description || '',
              dueDate: a.dueDate,
              maxPoints: a.maxPoints ?? 100,
              status: resolvedStatus,
              score: sub?.score ?? null,
              submittedAt: sub?.submittedAt ?? null,
              fileName: sub?.fileName ?? null,
              comment: sub?.note ?? null,
              rubric,
            }
          })
        const enrolledCount = enrollments.value.filter(
          (e) => String(e.courseId) === String(c.id)
        ).length
        const pendingCount = courseAssignments.filter((a) => canSubmitAssignment(a.status)).length
        const completedCount = courseAssignments.filter((a) =>
          ['submitted', 'late', 'graded'].includes(a.status)
        ).length
        const computedProgress = courseAssignments.length
          ? Math.round((completedCount / courseAssignments.length) * 100)
          : (c.progress ?? 0)

        return {
          ...c,
          progress: computedProgress,
          description: c.description || 'Course overview, syllabus expectations, assignments, and learning outcomes.',
          credits: c.credits || 3,
          schedule: c.schedule || 'Schedule TBA',
          outcomes: Array.isArray(c.outcomes) ? c.outcomes : [],
          section: c.section
            ? (String(c.section).toLowerCase().startsWith('section') ? c.section : `Section ${c.section}`)
            : 'Section A',
          instructor: facultyDisplayName(fac) || 'Instructor',
          instructorEmail: fac?.email || '',
          instructorDepartment: fac?.department || '',
          enrolledCount,
          assignments: courseAssignments,
          status: computedProgress >= 100 ? 'completed' : 'in-progress',
          pendingCount,
        }
      })
  })

  const inProgress = computed(() => enrolled.value.filter((c) => c.status === 'in-progress'))
  const completed = computed(() => enrolled.value.filter((c) => c.status === 'completed'))

  const filters = computed(() => [
    { key: 'all', label: 'All', count: enrolled.value.length },
    { key: 'in-progress', label: 'In Progress', count: inProgress.value.length },
    { key: 'completed', label: 'Completed', count: completed.value.length },
  ])

  const visible = computed(() => {
    const q = search.value.trim().toLowerCase()
    return enrolled.value.filter((c) => {
      const matchesFilter = filter.value === 'all' || c.status === filter.value
      const matchesSearch = !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
      return matchesFilter && matchesSearch
    })
  })

  function courseById(id) {
    return enrolled.value.find((c) => String(c.id) === String(id)) ?? null
  }

  return { semester, search, filter, enrolled, inProgress, completed, filters, visible, load, courseById }
})
