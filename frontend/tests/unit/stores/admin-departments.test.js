import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))

import { apiFetch } from '~/utils/api'
import { useAdminDepartmentsStore } from '~/stores/admin-departments'

describe('admin departments store', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  it('loads department data and derives instructor, course, and filter state', async () => {
    const store = useAdminDepartmentsStore()
    apiFetch
      .mockResolvedValueOnce([
        { departmentId: 1, departmentName: 'Computer Science', code: 'CS' },
        { departmentId: 2, departmentName: 'Mathematics', code: 'MATH' },
      ])
      .mockResolvedValueOnce([
        { id: 8, userId: 3, name: 'Ada Reyes', department: 'Computer Science' },
      ])
      .mockResolvedValueOnce([
        { id: 10, facultyId: 8, archived: false },
        { id: 11, facultyId: 8, archived: true },
      ])

    await expect(store.load()).resolves.toBe(true)
    expect(store.assignedInstructorCount).toBe(1)
    expect(store.needsInstructorCount).toBe(1)
    expect(store.activeCourseCount).toBe(1)
    expect(store.rows[0]).toMatchObject({
      status: 'Active',
      assignedFaculty: [{ name: 'Ada Reyes' }],
      activeCourses: [{ id: 10 }],
    })

    store.query = 'ada'
    expect(store.filteredRows.map((row) => row.departmentName)).toEqual(['Computer Science'])
    store.statusFilter = 'unassigned'
    expect(store.filteredRows).toEqual([])
  })

  it('creates a department and persists the selected instructor assignment', async () => {
    const store = useAdminDepartmentsStore()
    store.faculty = [{ id: 8, userId: 3, name: 'Ada Reyes' }]
    apiFetch
      .mockResolvedValueOnce({ departmentId: 1, departmentName: 'Data Science' })
      .mockResolvedValueOnce({ id: 3, department: 'Data Science' })
      .mockResolvedValueOnce([{ departmentId: 1, departmentName: 'Data Science' }])
      .mockResolvedValueOnce([{ id: 8, userId: 3, name: 'Ada Reyes', department: 'Data Science' }])
      .mockResolvedValueOnce([])

    await expect(store.createDepartment({
      departmentName: 'Data Science',
      code: 'DS',
      description: 'Data programs',
      instructorUserId: '3',
    })).resolves.toEqual({ ok: true, assignmentFailed: false })

    expect(apiFetch).toHaveBeenNthCalledWith(1, 'departments', {
      method: 'POST',
      body: { departmentName: 'Data Science', code: 'DS', description: 'Data programs' },
    })
    expect(apiFetch).toHaveBeenNthCalledWith(2, 'users/3', {
      method: 'PATCH',
      body: { department: 'Data Science' },
    })
    expect(store.notice).toBe('Data Science created and Ada Reyes assigned')
  })

  it('rejects duplicate departments without sending a create request', async () => {
    const store = useAdminDepartmentsStore()
    store.departments = [{ departmentName: 'Data Science' }]

    await expect(store.createDepartment({ departmentName: ' data science ' }))
      .resolves.toEqual({ ok: false })

    expect(store.createError).toBe('A department with this name already exists.')
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('assigns an instructor from the department action column and refreshes the table data', async () => {
    const store = useAdminDepartmentsStore()
    store.faculty = [{ id: 8, userId: 3, name: 'Ada Reyes' }]
    apiFetch
      .mockResolvedValueOnce({ id: 3, department: 'Computer Science' })
      .mockResolvedValueOnce([{ departmentId: 1, departmentName: 'Computer Science' }])
      .mockResolvedValueOnce([{ id: 8, userId: 3, name: 'Ada Reyes', department: 'Computer Science' }])
      .mockResolvedValueOnce([])

    await expect(store.assignInstructor(
      { departmentName: 'Computer Science' },
      '3'
    )).resolves.toBe(true)

    expect(apiFetch).toHaveBeenNthCalledWith(1, 'users/3', {
      method: 'PATCH',
      body: { department: 'Computer Science' },
    })
    expect(store.notice).toBe('Ada Reyes assigned to Computer Science')
  })
})
