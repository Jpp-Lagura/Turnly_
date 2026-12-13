import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/db', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, fetchTables: vi.fn() }
})
vi.mock('~/utils/student-submission', () => ({
  submitStudentAssignment: vi.fn(),
}))
vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))
vi.mock('~/utils/download', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, downloadBlob: vi.fn() }
})
vi.mock('~/utils/activity-logs', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, logActivity: vi.fn().mockResolvedValue(null) }
})

import { fetchTables } from '~/utils/db'
import { apiFetch } from '~/utils/api'
import { submitStudentAssignment } from '~/utils/student-submission'
import { downloadBlob } from '~/utils/download'
import { useAuthStore } from '~/stores/auth'
import { useStudentDashboardStore } from '~/stores/student-dashboard'
import { useAssignmentsStore } from '~/stores/students-assignments'
import { useSubmissionsStore } from '~/stores/students-submissions'
import { useGradesStore } from '~/stores/students-grades'

const fixedNow = new Date('2026-10-10T12:00:00Z')

function buildNormalizedFixture() {
  return {
    students: [
      { id: 'stu-001', userId: 10, name: 'Mia Santos' },
      { id: 'stu-002', userId: 20, name: 'Other Student' },
    ],
    enrollments: [
      { id: 'e-1', studentId: 'stu-001', courseId: 'c-1' },
      { id: 'e-2', studentId: 'stu-001', courseId: 'c-2' },
      { id: 'e-3', studentId: 'stu-002', courseId: 'c-3' },
    ],
    courses: [
      { id: 'c-1', code: 'IT202', name: 'Database Systems', semester: 'Fall 2026' },
      { id: 'c-2', code: 'CS301', name: 'Algorithms', semester: 'Fall 2026' },
      { id: 'c-3', code: 'BIO101', name: 'Biology', semester: 'Fall 2026' },
    ],
    faculty: [{ id: 'f-1', title: 'Prof.', name: 'Ada Reyes' }],
    assignments: [
      { id: 'a-1', courseId: 'c-1', title: 'ERD Modeling', dueDate: '2026-10-05T23:59:00Z', maxPoints: 100 },
      { id: 'a-2', courseId: 'c-1', title: 'SQL Queries', dueDate: '2026-10-11T08:00:00Z', maxPoints: 50 }, // due-soon (<24h)
      { id: 'a-3', courseId: 'c-2', title: 'Graph Traversal', dueDate: '2026-10-08T23:59:00Z', maxPoints: 100 }, // overdue
      { id: 'a-4', courseId: 'c-2', title: 'Dynamic Programming', dueDate: '2026-10-25T23:59:00Z', maxPoints: 100 }, // submitted late
      { id: 'a-5', courseId: 'c-3', title: 'Unenrolled Lab', dueDate: '2026-10-25T23:59:00Z', maxPoints: 100 },
    ],
    submissions: [
      { id: 'sub-1', assignmentId: 'a-1', studentId: 'stu-001', status: 'graded', score: 92, submittedAt: '2026-10-01T15:00:00Z', fileName: 'erd.pdf', fileSize: '1.1 MB' },
      { id: 'sub-2', assignmentId: 'a-4', studentId: 'stu-001', status: 'late', score: null, submittedAt: '2026-10-09T18:00:00Z', fileName: 'dp-notes.pdf', fileSize: '640 KB' },
      { id: 'sub-3', assignmentId: 'a-1', studentId: 'stu-002', status: 'graded', score: 50, submittedAt: '2026-10-04T15:00:00', fileName: 'other.pdf' },
    ],
    feedback: [
      { id: 'fb-1', submissionId: 'sub-1', facultyId: 'f-1', comment: 'Clean 3NF design.', createdAt: '2026-10-06T10:00:00', source: 'assignments' },
    ],
    rubricScores: [
      { id: 'rs-1', submissionId: 'sub-1', courseOutcome: 'CO1: Modeling', criterion: 'Entities', score: 38, maxScore: 40 },
    ],
    settings: [{ workspace: { semester: 'Fall 2026' } }],
  }
}

describe('student Pinia stores', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(fixedNow)
    fetchTables.mockResolvedValue(buildNormalizedFixture())
    apiFetch.mockReset()
    apiFetch.mockResolvedValue(new Blob(['submission file']))
    const auth = useAuthStore()
    auth.user = { id: 10, name: 'Mia Santos', role: 'student' }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('useStudentDashboardStore derives student-scoped KPIs, tabs, averageGrade, progress, and submission errors', async () => {
    const store = useStudentDashboardStore()
    await store.fetchAll()

    // Excludes BIO101 (unenrolled) and stu-002's submission
    expect(store.rows).toHaveLength(4)
    expect(store.courseCount).toBe(2)
    expect(store.averageGrade).toBe(92)
    expect(store.progress).toBe(50) // 2 completed (graded + late) out of 4
    expect(store.overdueCount).toBe(1) // a-3
    expect(store.dueSoonCount).toBe(1) // a-2
    expect(store.recentFeedback[0].feedback.by).toBe('Prof. Ada Reyes')

    store.activeTab = 'pending'
    expect(store.filtered.map((r) => r.id)).toEqual(['a-2', 'a-3'])

    store.activeTab = 'completed'
    expect(store.filtered.map((r) => r.id)).toEqual(['a-1', 'a-4'])

    submitStudentAssignment.mockResolvedValueOnce({ ok: false, message: 'Unsupported file format.' })
    const denied = await store.submit('a-2', 'bad.exe')
    expect(denied.ok).toBe(false)
    expect(store.error).toBe('Unsupported file format.')
  })

  it('useAssignmentsStore filters by tab, course, and search query, sorts rows, and resets pagination on filter change', async () => {
    const store = useAssignmentsStore()
    await store.load()

    expect(store.courseOptions).toEqual(['CS301', 'IT202'])
    expect(store.tabs.find((t) => t.key === 'overdue')?.count).toBe(1)
    expect(store.tabs.find((t) => t.key === 'due-soon')?.count).toBe(1)
    expect(store.tabs.find((t) => t.key === 'submitted')?.count).toBe(2) // graded + late

    store.page = 3
    store.search = 'sql'
    await nextTick()
    expect(store.page).toBe(1) // watcher resets page to 1
    expect(store.filtered.map((a) => a.title)).toEqual(['SQL Queries'])

    store.search = ''
    store.sort = 'title'
    expect(store.filtered.map((a) => a.title)).toEqual([
      'Dynamic Programming',
      'ERD Modeling',
      'Graph Traversal',
      'SQL Queries',
    ])
  })

  it('useSubmissionsStore filters by date range, search, course, and status, paginates, manages modals, and downloads backend files', async () => {
    const store = useSubmissionsStore()
    await store.load()

    // Both sub-1 (Oct 4) and sub-2 (Oct 9) fall inside default 'oct' range (Oct 1-13, 2026)
    expect(store.inRange).toHaveLength(2)
    expect(store.stats).toMatchObject({
      total: 2,
      onTime: 1,
      onTimePct: 50,
      late: 1,
      awaiting: 1,
    })
    expect(store.summary).toEqual({ graded: 1, awaiting: 1, revision: 0 })

    // Sort toggle (newestFirst true -> sub-2 first; false -> sub-1 first)
    expect(store.filtered[0].id).toBe('sub-2')
    store.toggleSort()
    expect(store.filtered[0].id).toBe('sub-1')

    // Search by filename
    store.query = 'dp-notes'
    expect(store.filtered.map((s) => s.id)).toEqual(['sub-2'])
    store.resetFilters()
    expect(store.filtered).toHaveLength(2)

    // Pagination bounds
    store.pageSize = 1
    expect(store.totalPages).toBe(2)
    expect(store.showingFrom).toBe(1)
    expect(store.showingTo).toBe(1)
    store.nextPage()
    expect(store.page).toBe(2)
    store.nextPage() // clamped at totalPages
    expect(store.page).toBe(2)
    store.prevPage()
    expect(store.page).toBe(1)

    // Switching to '7d' range excludes sub-1 (Oct 1, >7d before Oct 10) and clears stale IT202 course filter
    store.course = 'IT202'
    store.dateRangeId = '7d'
    await nextTick()
    expect(store.inRange.map((s) => s.id)).toEqual(['sub-2'])
    expect(store.course).toBe('')

    // Modal open/close & download action
    const item = store.items[0]
    store.openFeedback(item)
    expect(store.modalType).toBe('feedback')
    expect(store.modalItem?.id).toBe('sub-1')
    expect(store.modalItem?.feedback?.rubric[0].courseOutcome).toBe('CO1')
    store.closeModal()
    expect(store.modalType).toBeNull()

    await store.download(item)
    expect(apiFetch).toHaveBeenCalledWith(
      'assignments/a-1/submissions/sub-1/download',
      { responseType: 'blob' }
    )
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      'erd.pdf',
      'application/octet-stream'
    )
    expect(store.toast).toBe('Downloading erd.pdf')
  })

  it('useGradesStore computes overall average, letter grades per course, and exports CSV reports', async () => {
    const store = useGradesStore()
    await store.load()

    expect(store.overall).toBe(92)
    expect(store.pendingCount).toBe(1) // sub-2 is late (awaiting grade)
    const it202Row = store.courseRows.find((r) => r.code === 'IT202')
    const cs301Row = store.courseRows.find((r) => r.code === 'CS301')
    expect(it202Row).toMatchObject({ avg: 92, letter: 'A', gradedCount: 1, total: 2 })
    expect(cs301Row).toMatchObject({ avg: null, letter: null, gradedCount: 0, total: 2 })

    store.downloadReport()
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.stringContaining('"Mia Santos","Database Systems","IT202","1","2","92","A"'),
      'grade-report-fall-2026.csv',
      'text/csv;charset=utf-8'
    )
  })

  it('useGradesStore falls back to an enrolled course semester when the saved workspace term has no courses', async () => {
    const fixture = buildNormalizedFixture()
    fixture.courses = fixture.courses.map((course) => ({ ...course, semester: 'Spring 2027' }))
    fixture.settings = [{ userId: 10, workspace: { semester: 'Fall 2026' } }]
    fetchTables.mockResolvedValueOnce(fixture)

    const store = useGradesStore()
    await store.load()

    expect(store.semester).toBe('Spring 2027')
    expect(store.semesters).toContain('Spring 2027')
    expect(store.semesters).not.toContain('Fall 2026')
    expect(store.graded).toHaveLength(1)
    expect(store.overall).toBe(92)
    expect(store.courseRows.find((r) => r.code === 'IT202')).toMatchObject({
      avg: 92,
      letter: 'A',
      gradedCount: 1,
    })
    expect(store.updatedLabel).not.toBe('')
  })

  it('useGradesStore keeps a saved workspace term when it matches an enrolled course', async () => {
    const fixture = buildNormalizedFixture()
    fixture.settings = [{ userId: 10, workspace: { semester: 'Fall 2026' } }]
    fetchTables.mockResolvedValueOnce(fixture)

    const store = useGradesStore()
    await store.load()

    expect(store.semester).toBe('Fall 2026')
    expect(store.semesters[0]).toBe('Fall 2026')
  })

  it('useGradesStore renders numeric backend records for a Spring 2027 enrollment', async () => {
    fetchTables.mockResolvedValueOnce({
      students: [{ id: 1, userId: 2, name: 'Jpp Lagura' }],
      enrollments: [{ id: 1, studentId: 1, courseId: 1 }],
      courses: [{ id: 1, code: 'IT110', name: 'Web Technologies', semester: 'Spring 2027' }],
      assignments: [
        { id: 1, courseId: 1, title: 'html css', maxPoints: 100 },
        { id: 2, courseId: 1, title: 'javascript', maxPoints: 100 },
      ],
      submissions: [
        {
          id: 1,
          assignmentId: 1,
          studentId: 1,
          status: 'graded',
          score: 55,
          gradedAt: '2026-12-13T07:00:25.742Z',
          feedback: 'Good effort.',
        },
      ],
      feedback: [],
      faculty: [],
      settings: [{ userId: 2, workspace: { semester: 'Fall 2026' } }],
    })
    const auth = useAuthStore()
    auth.user = { id: 2, name: 'Jpp Lagura', role: 'student' }

    const store = useGradesStore()
    await store.load()

    expect(store.semester).toBe('Spring 2027')
    expect(store.overall).toBe(55)
    expect(store.pendingCount).toBe(0)
    expect(store.courseRows).toEqual([
      {
        code: 'IT110',
        name: 'Web Technologies',
        total: 2,
        gradedCount: 1,
        avg: 55,
        letter: 'F',
      },
    ])
    expect(store.recentFeedback[0]).toMatchObject({
      assignment: 'html css',
      score: 55,
      points: 100,
      comment: 'Good effort.',
    })
    expect(store.updatedLabel).not.toBe('')
  })
})
