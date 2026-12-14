import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))
vi.mock('~/utils/db', () => ({ fetchTables: vi.fn() }))

import { apiFetch } from '~/utils/api'
import { fetchTables } from '~/utils/db'
import { useAdminDashboardStore } from '~/stores/admin-dashboard'
import { useAdminCoursesStore } from '~/stores/admin-courses'
import { useAdminReportsStore } from '~/stores/admin-reports'
import { useAdminUsersStore } from '~/stores/admin-users'

describe('admin dashboard store', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  it('loads live dashboard endpoints and derives user statistics', async () => {
    apiFetch.mockResolvedValueOnce([{ status: 'Active' }, { status: 'Inactive' }])
    apiFetch.mockResolvedValueOnce([])
    const store = useAdminDashboardStore()

    await expect(store.load()).resolves.toBe(true)
    expect(store.activeUsersCount).toBe(1)
    expect(store.stats[0].value).toBe('2')
    expect(apiFetch).toHaveBeenNthCalledWith(1, 'users')
    expect(apiFetch).toHaveBeenNthCalledWith(2, 'transactions')
  })
})

describe('admin users store', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  it('loads, searches, and rejects duplicate account emails', async () => {
    apiFetch.mockResolvedValueOnce([
      { id: 1, name: 'Ada Reyes', email: 'ada@example.com', role: 'instructor' },
      { id: 2, name: 'Lin Chen', email: 'lin@example.com', role: 'student' },
    ])
    const store = useAdminUsersStore()

    await expect(store.loadUsers()).resolves.toBe(true)
    store.search = 'ada'
    expect(store.filteredUsers.map((user) => user.name)).toEqual(['Ada Reyes'])

    await expect(store.saveUser({
      mode: 'add',
      editingId: null,
      form: { name: 'Ada Duplicate', email: 'ADA@example.com', role: 'Student', status: 'Active' },
    })).resolves.toBe(false)
    expect(store.formErrors.email).toBe('An account with this email already exists.')
    expect(apiFetch).toHaveBeenCalledTimes(1)
  })
})

describe('admin reports store', () => {
  beforeEach(() => {
    fetchTables.mockReset()
    apiFetch.mockReset()
  })

  it('loads report tables, probes /api/health for API Health KPI, and reports fetch errors', async () => {
    apiFetch.mockResolvedValueOnce({ ok: true, status: 'ok', service: 'turnly' })
    fetchTables.mockResolvedValueOnce({
      users: [],
      courses: [{ semester: 'Spring 2027' }],
      faculty: [],
      students: [],
      enrollments: [],
      assignments: [],
      submissions: [],
      rubricScores: [],
      transactions: [],
    })
    const store = useAdminReportsStore()

    await expect(store.load()).resolves.toBe(true)
    expect(store.termOptions).toContainEqual({ value: 'Spring 2027', label: 'Spring 2027' })
    expect(store.kpiCards[4]).toMatchObject({
      label: 'API Health',
      value: '100%',
      tone: 'green',
    })

    apiFetch.mockRejectedValueOnce(new Error('Health check failed'))
    fetchTables.mockRejectedValueOnce(new Error('Reports unavailable'))
    await expect(store.load(true)).resolves.toBe(false)
    expect(store.error).toBe('Reports unavailable')
    expect(store.kpiCards[4]).toMatchObject({
      label: 'API Health',
      value: '0%',
      tone: 'rose',
    })
  })
})

describe('admin courses store', () => {
  beforeEach(() => {
    fetchTables.mockReset()
    apiFetch.mockReset()
  })

  it('loads course and instructor source data into the store', async () => {
    fetchTables.mockResolvedValueOnce({
      courses: [{ id: 1 }],
      users: [{ id: 2 }],
      faculty: [],
      enrollments: [],
      assignments: [],
    })
    const store = useAdminCoursesStore()

    await expect(store.load()).resolves.toBe(true)
    expect(store.courses).toEqual([{ id: 1 }])
    expect(store.users).toEqual([{ id: 2 }])
    expect(store.error).toBe('')
  })

  it('creates and updates courses through the backend store actions', async () => {
    apiFetch.mockResolvedValueOnce({ id: 4, code: 'CS101', archived: false })
    apiFetch.mockResolvedValueOnce({})
    const store = useAdminCoursesStore()

    await store.createCourse({ id: 4, code: 'CS101', archived: false })
    await store.updateCourse(4, { archived: true })

    expect(apiFetch).toHaveBeenNthCalledWith(1, 'courses', {
      method: 'POST',
      body: { id: 4, code: 'CS101', archived: false },
    })
    expect(apiFetch).toHaveBeenNthCalledWith(2, 'courses/4', {
      method: 'PATCH',
      body: { archived: true },
    })
    expect(store.courses[0].archived).toBe(true)
  })

  it('enrolls and unenrolls students in a course through the enrollments API', async () => {
    apiFetch.mockResolvedValueOnce({
      id: 55,
      enrollmentId: 55,
      courseId: 4,
      studentId: 9,
      status: 'Active',
      student: { studentId: 9, userId: 12, name: 'Lin Chen', studentNumber: '261-00999' },
    })
    apiFetch.mockResolvedValueOnce({ enrollmentId: 55 })

    const store = useAdminCoursesStore()
    const created = await store.enrollStudent({ courseId: '4', userId: '12' })

    expect(apiFetch).toHaveBeenNthCalledWith(1, 'enrollments', {
      method: 'POST',
      body: { courseId: 4, userId: 12 },
    })
    expect(created).toMatchObject({ id: 55, courseId: 4, studentId: 9 })
    expect(store.enrollments).toHaveLength(1)
    expect(store.students).toContainEqual(
      expect.objectContaining({ id: 9, userId: 12, name: 'Lin Chen' })
    )

    await store.unenrollStudent(55)
    expect(apiFetch).toHaveBeenNthCalledWith(2, 'enrollments/55', {
      method: 'DELETE',
    })
    expect(store.enrollments).toHaveLength(0)
  })
})
