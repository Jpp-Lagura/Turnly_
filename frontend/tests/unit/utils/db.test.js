import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))

import { apiFetch } from '~/utils/api'
import {
  ensureArray,
  ensureInstructorFacultyRecord,
  facultyDisplayName,
  fetchTables,
  filterInstructorCourses,
  formatCourseBanner,
  formatDueLabel,
  formatShortDateTime,
  initialsOf,
  nextAutoId,
  pickFeedback,
  pickInstructorCourse,
  resolveInstructorFacultyIds,
  resolveStudentRecord,
  splitInstructorName,
  toInstructorSubmissionStatus,
} from '~/utils/db'

const faculty = [
  { id: '1', title: 'Prof.', name: 'Ada Reyes', email: 'ada.reyes@school.test', userId: 10 },
  { id: '2', title: 'Dr.', name: 'Ben Cruz', email: 'BEN.CRUZ@school.test', userId: null },
]

const courses = [
  { id: 'c1', code: 'IT101', name: 'Intro to IT', facultyId: '1', section: '', archived: false },
  { id: 'c2', code: 'IT202', name: 'Web Systems', facultyId: '1', section: 'B', archived: false },
  { id: 'c3', code: 'IT303', name: 'Old Course', facultyId: '1', section: 'A', archived: true },
  { id: 'c4', code: 'CS110', name: 'Programming', facultyId: '2', section: 'A', archived: false },
]

describe('db utils', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  describe('ensureArray', () => {
    it('returns arrays untouched', () => {
      const list = [1, 2]
      expect(ensureArray(list, 'users')).toBe(list)
    })

    it.each([null, undefined, {}, 'users', 42])('throws a TypeError naming the collection for %p', (bad) => {
      expect(() => ensureArray(bad, 'users')).toThrow(new TypeError('The users API response must be an array.'))
    })
  })

  describe('fetchTables', () => {
    it('fetches every named collection and keys the results by name', async () => {
      apiFetch.mockImplementation(async (name) => [{ from: name }])
      const tables = await fetchTables(['students', 'courses'])
      expect(apiFetch).toHaveBeenCalledTimes(2)
      expect(tables).toEqual({ students: [{ from: 'students' }], courses: [{ from: 'courses' }] })
    })

    it('rejects when any collection response is malformed', async () => {
      apiFetch.mockImplementation(async (name) => (name === 'courses' ? { error: 'boom' } : []))
      await expect(fetchTables(['students', 'courses'])).rejects.toThrow('courses API response must be an array')
    })

    it('propagates network failures', async () => {
      apiFetch.mockRejectedValue(new Error('503 Service Unavailable'))
      await expect(fetchTables(['students'])).rejects.toThrow('503')
    })
  })

  describe('name helpers', () => {
    it.each([
      ['Prof. Ada Reyes', { title: 'Prof.', name: 'Ada Reyes' }],
      ['dr. Ben Cruz', { title: 'dr.', name: 'Ben Cruz' }],
      ['  Mrs.   Lena Ong  ', { title: 'Mrs.', name: 'Lena Ong' }],
      ['Carla Diaz', { title: '', name: 'Carla Diaz' }],
      ['', { title: '', name: '' }],
      [null, { title: '', name: '' }],
    ])('splitInstructorName(%p)', (input, expected) => {
      expect(splitInstructorName(input)).toEqual(expected)
    })

    it('facultyDisplayName joins title and name without duplicating an embedded title', () => {
      expect(facultyDisplayName({ title: 'Prof.', name: 'Ada Reyes' })).toBe('Prof. Ada Reyes')
      expect(facultyDisplayName({ title: 'Prof.', name: 'Prof. Ada Reyes' })).toBe('Prof. Ada Reyes')
      expect(facultyDisplayName({ title: '', name: 'Ada Reyes' })).toBe('Ada Reyes')
      expect(facultyDisplayName(null)).toBe('')
    })

    it.each([
      ['Ada Reyes', 'AR'],
      ['ada maria reyes', 'AM'],
      ['Plato', 'P'],
      ['', '?'],
      [undefined, '?'],
    ])('initialsOf(%p) -> %p', (input, expected) => {
      expect(initialsOf(input)).toBe(expected)
    })
  })

  describe('date formatters', () => {
    it('formats valid ISO strings and guards invalid input', () => {
      expect(formatDueLabel('2026-10-05T14:30:00')).toBe('Oct 5, 2026 · 2:30 PM')
      expect(formatDueLabel('')).toBe('')
      expect(formatDueLabel('not-a-date')).toBe('')
      expect(formatShortDateTime('2026-10-05T09:05:00')).toBe('Oct 5 · 9:05 AM')
      expect(formatShortDateTime(null)).toBe('—')
      expect(formatShortDateTime('garbage')).toBe('—')
    })
  })

  describe('toInstructorSubmissionStatus', () => {
    it.each([
      ['graded', 'graded'],
      ['submitted', 'needs-review'],
      ['late', 'needs-review'],
      ['needs-revision', 'needs-review'],
      ['pending', 'missing'],
      [undefined, 'missing'],
    ])('%p -> %p', (input, expected) => {
      expect(toInstructorSubmissionStatus(input)).toBe(expected)
    })
  })

  describe('resolveStudentRecord', () => {
    const students = [
      { id: 'stu-001', userId: 7, name: 'Mia' },
      { id: 'stu-002', userId: '8', name: 'Leo' },
    ]

    it('matches by userId or by student id, comparing as strings', () => {
      expect(resolveStudentRecord(students, '7')?.name).toBe('Mia')
      expect(resolveStudentRecord(students, 8)?.name).toBe('Leo')
      expect(resolveStudentRecord(students, 'stu-002')?.name).toBe('Leo')
    })

    it('returns null for unknown or missing ids', () => {
      expect(resolveStudentRecord(students, 99)).toBeNull()
      expect(resolveStudentRecord(students, null)).toBeNull()
      expect(resolveStudentRecord(students, undefined)).toBeNull()
    })
  })

  describe('instructor course ownership', () => {
    it('resolves faculty ids by userId first, then by case-insensitive email', () => {
      expect([...resolveInstructorFacultyIds({ id: 10, email: 'x@y.z' }, faculty)]).toEqual(['1'])
      expect([...resolveInstructorFacultyIds({ id: 55, email: 'ben.cruz@school.test' }, faculty)]).toEqual(['2'])
      expect(resolveInstructorFacultyIds(null, faculty).size).toBe(0)
      expect(resolveInstructorFacultyIds({ id: 55, email: 'nobody@school.test' }, faculty).size).toBe(0)
    })

    it('filters courses to the ones owned by the instructor', () => {
      const owned = filterInstructorCourses(courses, { id: 10 }, faculty)
      expect(owned.map((c) => c.code)).toEqual(['IT101', 'IT202', 'IT303'])
      expect(filterInstructorCourses(courses, { id: 999 }, faculty)).toEqual([])
    })

    it('prefers an active course with a section, then any active course, then archived ones', () => {
      expect(pickInstructorCourse(courses, { id: 10 }, faculty)?.code).toBe('IT202')

      const noSection = courses.map((c) => ({ ...c, section: '' }))
      expect(pickInstructorCourse(noSection, { id: 10 }, faculty)?.code).toBe('IT101')

      const onlyArchived = [courses[2]]
      expect(pickInstructorCourse(onlyArchived, { id: 10 }, faculty)?.code).toBe('IT303')
      expect(pickInstructorCourse(courses, { id: 999 }, faculty)).toBeNull()
    })
  })

  describe('formatCourseBanner', () => {
    it('returns an empty banner when no course is selected', () => {
      expect(formatCourseBanner(null)).toEqual({ id: null, code: '', title: '', term: '', section: '', students: 0 })
    })

    it('normalises the section label and falls back on defaults', () => {
      expect(formatCourseBanner({ id: 'c2', code: 'IT202', name: 'Web', section: 'B', semester: 'Spring 2027' }, 31))
        .toEqual({ id: 'c2', code: 'IT202', title: 'Web', term: 'Spring 2027', section: 'Section B', students: 31 })
      expect(formatCourseBanner({ id: 'c1', code: 'IT101', name: 'Intro', section: 'Section C' }).section).toBe('Section C')
      const fallback = formatCourseBanner({ id: 'c1', code: 'IT101', name: 'Intro' })
      expect(fallback.section).toBe('Section A')
      expect(fallback.term).toBe('Fall 2026')
    })
  })

  describe('pickFeedback', () => {
    const list = [
      { id: 'f1', submissionId: 5, source: 'assignments', comment: 'A' },
      { id: 'f2', submissionId: '5', source: 'submissions', comment: 'B' },
      { id: 'f3', submissionId: 6, source: 'assignments', comment: 'C' },
    ]

    it('prefers feedback from the requested source', () => {
      expect(pickFeedback(list, 5, 'submissions')?.id).toBe('f2')
      expect(pickFeedback(list, '5', 'assignments')?.id).toBe('f1')
    })

    it('falls back to the first match, or null when none exist', () => {
      expect(pickFeedback(list, 6, 'submissions')?.id).toBe('f3')
      expect(pickFeedback(list, 7, 'submissions')).toBeNull()
    })
  })

  describe('nextAutoId', () => {
    it('increments numeric ids', () => {
      expect(nextAutoId([{ id: '1' }, { id: '7' }, { id: '3' }])).toBe('8')
      expect(nextAutoId([])).toBe('1')
      expect(nextAutoId(null)).toBe('1')
    })

    it('respects prefix and zero padding, ignoring ids in other formats', () => {
      const rows = [{ id: 'stu-001' }, { id: 'stu-009' }, { id: 'legacy-55' }, { id: '1700000000000' }]
      expect(nextAutoId(rows, 'stu-', 3)).toBe('stu-010')
      expect(nextAutoId([{ id: 'ACT-0099' }], 'ACT-', 4)).toBe('ACT-0100')
    })

    it('ignores timestamp-like ids (>= 1e9) so new ids stay short', () => {
      expect(nextAutoId([{ id: '1765500000000' }, { id: '4' }])).toBe('5')
    })
  })

  describe('ensureInstructorFacultyRecord', () => {
    it('returns null without a user id', async () => {
      expect(await ensureInstructorFacultyRecord(null)).toBeNull()
      expect(await ensureInstructorFacultyRecord({ name: 'x' })).toBeNull()
      expect(apiFetch).not.toHaveBeenCalled()
    })

    it('returns an existing, up-to-date record without writing', async () => {
      const existing = { id: '1', userId: 10, email: 'ada.reyes@school.test', department: 'IT' }
      const result = await ensureInstructorFacultyRecord(
        { id: 10, email: 'ada.reyes@school.test', department: 'IT' },
        [existing]
      )
      expect(result).toBe(existing)
      expect(apiFetch).not.toHaveBeenCalled()
    })

    it('PATCHes an existing profile department and email through the backend', async () => {
      apiFetch.mockResolvedValue({ id: '2', userId: 77, department: 'Engineering' })
      const result = await ensureInstructorFacultyRecord(
        { id: 77, email: 'ben.cruz@school.test', department: 'Engineering' },
        [{ id: '2', userId: 77, email: 'BEN.CRUZ@school.test', department: 'IT' }]
      )
      expect(apiFetch).toHaveBeenCalledWith('faculty/2', {
        method: 'PATCH',
        body: { department: 'Engineering', email: 'ben.cruz@school.test' },
      })
      expect(result).toMatchObject({ id: '2', userId: 77, department: 'Engineering' })
    })

    it('creates a new faculty record with a parsed title when none exists', async () => {
      apiFetch.mockResolvedValue({
        id: 3,
        name: 'Dr. Nina Park',
        department: 'Sciences',
        email: 'nina@school.test',
        userId: 42,
      })
      const result = await ensureInstructorFacultyRecord(
        { id: 42, name: 'Dr. Nina Park', email: 'nina@school.test', department: 'Sciences' },
        faculty
      )
      expect(apiFetch).toHaveBeenCalledWith('faculty', expect.objectContaining({ method: 'POST' }))
      expect(result).toEqual({
        id: 3,
        name: 'Dr. Nina Park',
        department: 'Sciences',
        email: 'nina@school.test',
        userId: 42,
      })
      expect(apiFetch.mock.calls[0][1].body).not.toHaveProperty('id')
    })

    it('surfaces errors when the POST fails', async () => {
      apiFetch.mockRejectedValue(new Error('offline'))
      await expect(ensureInstructorFacultyRecord({ id: 42, name: 'Sam Lee' }, []))
        .rejects.toThrow('offline')
    })

    it('loads the faculty list from the API when none is preloaded', async () => {
      apiFetch.mockImplementation(async (path) => (path === 'faculty' ? faculty : null))
      const result = await ensureInstructorFacultyRecord({ id: 10, email: 'ada.reyes@school.test' })
      expect(apiFetch).toHaveBeenCalledWith('faculty')
      expect(result.id).toBe('1')
    })
  })
})
