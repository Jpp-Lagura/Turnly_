import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn().mockResolvedValue({}) }))
vi.mock('~/utils/transactions', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, recordTransaction: vi.fn().mockResolvedValue(null) }
})
vi.mock('~/utils/activity-logs', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, logActivity: vi.fn().mockResolvedValue(null) }
})
vi.mock('~/utils/audit-logs', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, logAudit: vi.fn().mockResolvedValue(null) }
})

import { apiFetch } from '~/utils/api'
import { logAudit } from '~/utils/audit-logs'
import { buildStarterRubric } from '~/utils/rubrics'
import { useAuthStore } from '~/stores/auth'
import { useInstructorAssignmentsStore } from '~/stores/instructor-assignments'
import { useInstructorCoursesStore } from '~/stores/instructor-courses'
import { useInstructorGradebookStore } from '~/stores/instructor-gradebook'
import { useSettingsStore } from '~/stores/settings'

describe('instructor and settings Pinia stores', () => {
  beforeEach(() => {
    apiFetch.mockReset()
    apiFetch.mockResolvedValue({})
    const auth = useAuthStore()
    auth.user = { id: 3, name: 'Prof. Ada Reyes', email: 'ada@school.test', role: 'instructor' }
  })

  describe('useInstructorAssignmentsStore CRUD and rubric grading', () => {
    it('validates assignment creation, updates existing assignments, toggles publish state, and grades submissions via rubric', () => {
      const store = useInstructorAssignmentsStore()
      store.course = { id: 'c-1', code: 'IT202', title: 'Database Systems', students: 25 }

      // Rejects missing title/dueAt or invalid rubric (< 3 distinct COs)
      expect(store.createAssignment({ title: '  ', dueAt: '', description: '', rubric: [] }, true))
        .toEqual({ ok: false, error: 'Add a title and a due date.' })

      const twoCoRubric = [
        { courseOutcome: 'CO1', criterion: 'A', maxScore: 50 },
        { courseOutcome: 'CO2', criterion: 'B', maxScore: 50 },
      ]
      expect(store.createAssignment({ title: 'Midterm', dueAt: '2026-10-20T23:59', description: '', rubric: twoCoRubric }, true).ok)
        .toBe(false)

      // Valid draft creation
      const validRubric = buildStarterRubric(100)
      const created = store.createAssignment(
        { title: 'Midterm ERD', dueAt: '2026-10-20T23:59', description: 'Normalize to 3NF', rubric: validRubric },
        false
      )
      expect(created).toEqual({ ok: true })
      expect(store.counts).toEqual({ all: 1, published: 0, draft: 1 })

      const assignId = store.assignments[0].id
      store.togglePublish(assignId)
      expect(store.counts).toEqual({ all: 1, published: 1, draft: 0 })

      // Update assignment title and point weights
      const updatedRubric = validRubric.map((r) => ({ ...r, maxScore: 50 }))
      expect(
        store.updateAssignment(assignId, {
          title: 'Midterm ERD (Revised)',
          dueAt: '2026-10-22T23:59',
          description: 'Updated',
          rubric: updatedRubric,
        })
      ).toEqual({ ok: true })
      expect(store.assignments[0].points).toBe(150)

      // Rubric grading: rejects incomplete scores, saves draft, then publishes grade
      store.submissions = [
        {
          id: 'sub-1',
          assignmentId: assignId,
          name: 'Mia Santos',
          status: 'needs-review',
          score: null,
          draftScore: null,
          feedback: '',
          rubricRows: [],
        },
      ]

      store.saveDraft('sub-1', [{ criterionId: '1', criterion: 'A', maxScore: 50, score: '' }], '')
      expect(store.toast).toContain('Enter scores for all rubric criteria')
      expect(store.submissions[0].draftScore).toBeNull()

      const filledRows = store.assignments[0].rubric.map((r) => ({
        criterionId: r.id,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: 45,
      }))
      store.saveDraft('sub-1', filledRows, 'Good draft')
      expect(store.submissions[0].draftScore).toBe(135)
      expect(store.submissions[0].status).toBe('needs-review')

      store.publishGrade('sub-1', filledRows, 'Excellent final submission!')
      expect(store.submissions[0]).toMatchObject({
        status: 'graded',
        score: 135,
        draftScore: null,
        feedback: 'Excellent final submission!',
      })
      expect(store.assignments[0].graded).toBe(1)
      expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'GRADE_PUBLISHED' }))
    })
  })

  describe('useInstructorCoursesStore roster and archive management', () => {
    it('enrolls students, blocks duplicates, removes students, validates quick review scores, and archives courses', () => {
      const store = useInstructorCoursesStore()
      store.courses = [
        { id: 1, code: 'IT202', title: 'Database Systems', section: 'Section A', students: 0, publishedAssignments: 2, archived: false },
        { id: 2, code: 'IT305', title: 'Cloud Ops', section: 'Section B', students: 0, publishedAssignments: 1, archived: false },
      ]
      store.selectedCourseId = 1
      store.studentDirectory = [
        { id: 'stu-001', userId: 10, name: 'Mia Santos', email: 'mia@school.test', studentId: '261-01234', persisted: true },
      ]

      expect(store.addStudent('   ')).toBe(false)
      expect(store.addStudent('mia@school.test')).toBe(true)
      expect(store.courseStudents).toHaveLength(1)
      expect(store.selectedCourse.students).toBe(1)

      // Duplicate enrollment guard
      expect(store.addStudent('Mia Santos')).toBe(false)
      expect(store.toast).toBe('Mia Santos is already enrolled')

      // Score validation in markReviewed
      const rosterRowId = store.courseStudents[0].id
      store.markReviewed(rosterRowId, 120)
      expect(store.toast).toBe('Enter a score from 0 to 100')
      expect(store.courseStudents[0].reviewStatus).toBe('not-submitted')

      store.markReviewed(rosterRowId, 95)
      expect(store.courseStudents[0]).toMatchObject({ score: 95, reviewStatus: 'reviewed', report: '95 / 100' })

      // Remove student from roster
      store.removeStudent(rosterRowId)
      expect(store.courseStudents).toHaveLength(0)
      expect(store.selectedCourse.students).toBe(0)

      // Archiving selected course shifts selection to remaining active course
      store.toggleArchive(1)
      expect(store.courses[0].archived).toBe(true)
      expect(store.selectedCourseId).toBe(2)

      // openRosterForCourse switches active course and opens roster modal for that course
      store.courses[0].archived = false
      store.openRosterForCourse(1)
      expect(store.selectedCourseId).toBe(1)
      expect(store.modal).toEqual({ type: 'roster', id: 1 })
    })

    it('preserves selectedCourseId across load(true), tolerates /users failure, and rolls back with assignError on API error', async () => {
      const store = useInstructorCoursesStore()
      apiFetch.mockImplementation(async (resource, options) => {
        if (resource === 'courses') {
          return [
            { id: 1, code: 'IT202', name: 'Database Systems', semester: 'Spring 2027', section: 'A', facultyId: 1, archived: false },
            { id: 2, code: 'IT110', name: 'Web Technologies', semester: 'Spring 2027', section: 'A', facultyId: 1, archived: false },
          ]
        }
        if (resource === 'assignments' || resource === 'submissions' || resource === 'enrollments') return []
        if (resource === 'students') {
          return [{ id: 5, userId: 12, name: 'Jpp Lagura', email: 'johnpaul.lagura@carsu.edu.ph', studentId: 'DEMO-STUDENT-001', department: 'General' }]
        }
        if (resource === 'faculty') {
          return [{ id: 1, userId: 3, name: 'Prof. Ada Reyes', email: 'ada@school.test' }]
        }
        if (resource === 'users') {
          throw new Error('403 Forbidden')
        }
        if (resource === 'enrollments' && options?.method === 'POST') {
          return { id: 77, enrollmentId: 77, courseId: 2, studentId: 5 }
        }
        return {}
      })

      await store.load(true)
      expect(store.courses).toHaveLength(2)
      expect(store.selectedCourseId).toBe(1)

      // Select second active course (IT110) and reload -> stays on IT110 (id: 2)
      store.selectCourse(2)
      await store.load(true)
      expect(store.selectedCourseId).toBe(2)

      // Failed POST /enrollments surfaces assignError and rolls back optimistic student count
      apiFetch.mockImplementationOnce(async () => {
        const err = new Error('Forbidden')
        err.data = { message: 'Course enrollment failed.' }
        throw err
      })
      expect(store.addStudent(store.unenrolledStudents[0])).toBe(true)
      await store._lastEnrollPromise
      expect(store.assignError).toBe('Course enrollment failed.')
      expect(store.selectedCourse.students).toBe(0)
    })
  })

  describe('useInstructorGradebookStore status derivation, score validation, batch publish, and CSV export', () => {
    it('derives row statuses, filters students, rejects out-of-range scores, saves drafts, and publishes all drafts', async () => {
      const store = useInstructorGradebookStore()
      store.course = { id: 'c-1', code: 'IT202', title: 'Database Systems', section: 'Section A', students: 2 }
      store.assignments = [
        { id: 'a1', title: 'ERD', points: 50, dueAt: '2026-10-05', rubric: buildStarterRubric(50) },
        { id: 'a2', title: 'SQL', points: 50, dueAt: '2026-10-12', rubric: buildStarterRubric(50) },
      ]
      store.records = [
        {
          id: 'gb-1',
          studentId: 'stu-1',
          name: 'Mia Santos',
          section: 'Section A',
          scores: {
            a1: { submissionId: 's1', status: 'graded', score: 45, draftScore: null },
            a2: { submissionId: 's2', status: 'needs-review', score: null, draftScore: null },
          },
        },
        {
          id: 'gb-2',
          studentId: 'stu-2',
          name: 'Leo Cruz',
          section: 'Section A',
          scores: {
            a1: { submissionId: null, status: 'missing', score: null, draftScore: null },
            a2: { submissionId: null, status: 'missing', score: null, draftScore: null },
          },
        },
      ]

      expect(store.rows[0].overallStatus).toBe('in-progress')
      expect(store.rows[1].overallStatus).toBe('not-submitted')

      store.search = 'leo'
      expect(store.filteredRows.map((r) => r.name)).toEqual(['Leo Cruz'])
      store.search = ''

      // Out-of-range score (> 50 points) is rejected
      const invalidSave = await store.saveStudentGrades('gb-1', { a1: 45, a2: 65 }, false)
      expect(invalidSave).toBe(false)
      expect(store.toast).toBe('Scores for SQL must be between 0 and 50')

      // Save as draft -> row moves to 'draft' status with 2 draft entries (a1 and a2)
      const draftSaved = await store.saveStudentGrades('gb-1', { a1: 45, a2: 40 }, false)
      expect(draftSaved).toBe(true)
      expect(store.rows[0].overallStatus).toBe('draft')
      expect(store.draftEntries).toHaveLength(2)

      // Batch publish all drafts -> Mia becomes fully graded with 85% course grade
      await store.publishAllDrafts()
      expect(store.draftEntries).toHaveLength(0)
      expect(store.rows[0]).toMatchObject({
        overallStatus: 'published',
        allGraded: true,
        coursePct: '85%',
      })
      expect(store.csv).toContain('"Mia Santos","Section A","45","40","Published","85%"')
    })
  })

  describe('useSettingsStore validation, dirty tracking, password update, 2FA, and session management', () => {
    it('validates profile and notification delivery rules, tracks dirty state, saves, and discards', async () => {
      const store = useSettingsStore()
      store.setIdentity({ id: 3, name: 'Ada Reyes', email: 'ada@school.test', role: 'instructor' })

      expect(store.isDirty).toBe(false)
      expect(store.isValid).toBe(true)

      // Blank email with email delivery fails cross-field validation
      store.draft.profile.email = ''
      store.draft.notifications.delivery = 'email'
      expect(store.isDirty).toBe(true)
      expect(store.isValid).toBe(false)
      expect(store.errors.email).toBe('Add a contact email to receive email notifications.')

      // Save is blocked while invalid
      expect(await store.save()).toBe(false)

      // Discard restores saved snapshot
      store.discard()
      expect(store.isDirty).toBe(false)
      expect(store.draft.profile.email).toBe('ada@school.test')

      // Admin account is permitted to keep the "admin" handle without an @ domain
      store.account.role = 'Admin'
      store.draft.profile.email = 'admin'
      expect(store.errors.email).toBeUndefined()

      // Valid save persists and updates document theme
      store.draft.appearance.theme = 'dark'
      expect(await store.save()).toBe(true)
      expect(store.hasSaved).toBe(true)
      expect(store.isDirty).toBe(false)
      expect(document.documentElement.dataset.theme).toBe('dark')
    })

    it('enforces password complexity, verifies current password against API, manages 2FA, and revokes sessions', async () => {
      vi.useFakeTimers()
      const store = useSettingsStore()
      store.userId = 3

      expect(await store.changePassword({ current: '', next: 'StrongPass1', confirm: 'StrongPass1' }))
        .toEqual({ ok: false, error: 'Enter your current password.' })

      expect(await store.changePassword({ current: 'old', next: 'weakpass', confirm: 'weakpass' }))
        .toEqual({ ok: false, error: 'New password does not meet the requirements.' })

      expect(await store.changePassword({ current: 'SamePass1', next: 'SamePass1', confirm: 'SamePass1' }))
        .toEqual({ ok: false, error: 'New password must be different from the current one.' })

      expect(await store.changePassword({ current: 'OldPass1', next: 'NewPass1', confirm: 'Mismatch1' }))
        .toEqual({ ok: false, error: 'Passwords do not match.' })

      // Wrong current password triggers PASSWORD_CHANGE_FAILED audit log
      apiFetch.mockRejectedValueOnce({
        data: { message: 'Current password is incorrect.' },
      })
      const wrongCur = await store.changePassword({
        current: 'WrongCurrent1',
        next: 'UpdatedPass9',
        confirm: 'UpdatedPass9',
      })
      expect(wrongCur).toEqual({ ok: false, error: 'Current password is incorrect.' })
      expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'PASSWORD_CHANGE_FAILED', status: 'FAILURE' }))

      // Correct current password PATCHes user record
      apiFetch.mockResolvedValueOnce({ message: 'Password changed successfully.' })
      const okChange = await store.changePassword({
        current: 'RealCurrentPassword1',
        next: 'UpdatedPass9',
        confirm: 'UpdatedPass9',
      })
      expect(okChange).toEqual({ ok: true })
      expect(apiFetch).toHaveBeenCalledWith('users/3/password', {
        method: 'PATCH',
        body: {
          currentPassword: 'RealCurrentPassword1',
          newPassword: 'UpdatedPass9',
          confirmPassword: 'UpdatedPass9',
        },
      })
      expect(store.account.passwordChangedAt).toBeTruthy()

      // 2FA validation & toggle
      expect(await store.enableTwoFactor('12ab')).toEqual({ ok: false, error: 'Enter the 6-digit code.' })
      const enablePromise = store.enableTwoFactor('482910')
      vi.advanceTimersByTime(500)
      expect(await enablePromise).toEqual({ ok: true })
      expect(store.account.twoFactor).toBe(true)

      store.disableTwoFactor()
      expect(store.account.twoFactor).toBe(false)

      // Session revocation
      store.account.sessions = [
        { id: 'sess-current', current: true },
        { id: 'sess-phone', current: false },
        { id: 'sess-tablet', current: false },
      ]
      store.signOutSession('sess-phone')
      expect(store.account.sessions).toHaveLength(2)
      store.signOutOtherSessions()
      expect(store.account.sessions).toEqual([{ id: 'sess-current', current: true }])
    })
  })
})
