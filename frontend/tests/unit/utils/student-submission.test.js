import { describe, expect, it, vi } from 'vitest'
import {
  MAX_SUBMISSION_BYTES,
  ensureStudentRecord,
  extractFileExtension,
  formatDocumentTypeLabel,
  formatFileSize,
  submitStudentAssignment,
  validateSubmissionFile,
} from '~/utils/student-submission'

const studentUser = { id: 10, name: 'Mia Santos', email: 'mia@school.test', role: 'student' }

function createMockDb(overrides = {}) {
  const db = {
    assignments: [{ id: 'a-1', courseId: 'c-1', title: 'ERD Project', dueDate: '2026-10-20T23:59:00Z', maxPoints: 100 }],
    courses: [{ id: 'c-1', code: 'IT202', name: 'Database Systems', archived: false }],
    enrollments: [{ id: 'e-1', studentId: 'stu-001', courseId: 'c-1' }],
    students: [{ id: 'stu-001', userId: 10, name: 'Mia Santos' }],
    submissions: [],
    ...overrides,
  }

  const fetcher = vi.fn(async (resource, options = {}) => {
    const method = (options.method || 'GET').toUpperCase()
    if (method === 'GET') {
      if (!(resource in db)) throw new Error(`Unknown collection: ${resource}`)
      return db[resource]
    }
    if (method === 'POST') {
      const row = { ...options.body }
      db[resource].push(row)
      return row
    }
    if (method === 'PATCH') {
      const [col, id] = resource.split('/')
      const target = db[col].find((item) => String(item.id) === String(id))
      Object.assign(target, options.body)
      return target
    }
    return null
  })

  return { db, fetcher }
}

describe('student-submission utilities', () => {
  describe('formatFileSize and extractFileExtension', () => {
    it('formats byte counts across B, KB, and MB ranges', () => {
      expect(formatFileSize(0)).toBe('0 B')
      expect(formatFileSize(-12)).toBe('0 B')
      expect(formatFileSize(512)).toBe('512 B')
      expect(formatFileSize(2048)).toBe('2 KB')
      expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB')
    })

    it('extracts lowercase extensions while rejecting dotfiles and trailing dots', () => {
      expect(extractFileExtension('report.final.PDF')).toBe('pdf')
      expect(extractFileExtension('  slides.PPTX ')).toBe('pptx')
      expect(extractFileExtension('.gitignore')).toBe('')
      expect(extractFileExtension('archive.')).toBe('')
      expect(extractFileExtension('README')).toBe('')
      expect(formatDocumentTypeLabel('research-paper.docx')).toBe('DOCX')
      expect(formatDocumentTypeLabel('legacy-essay.doc')).toBe('DOC')
      expect(formatDocumentTypeLabel('final.pdf')).toBe('PDF')
    })
  })

  describe('validateSubmissionFile', () => {
    it('denies missing, empty (0 B), unsupported format, and >20 MB files with actionable codes', () => {
      expect(validateSubmissionFile(null)).toMatchObject({ ok: false, code: 'NO_FILE', canRetry: true })
      expect(validateSubmissionFile({ name: '   ' })).toMatchObject({ ok: false, code: 'NO_FILE' })

      expect(validateSubmissionFile({ name: 'empty.pdf', size: 0 })).toMatchObject({
        ok: false,
        code: 'EMPTY_FILE',
        fileSize: '0 B',
      })

      expect(validateSubmissionFile({ name: 'malware.exe', size: 4096 })).toMatchObject({
        ok: false,
        code: 'INVALID_FORMAT',
      })

      expect(validateSubmissionFile({ name: 'huge.zip', size: MAX_SUBMISSION_BYTES + 1 })).toMatchObject({
        ok: false,
        code: 'FILE_TOO_LARGE',
      })
    })

    it('accepts supported extensions up to the exact 20 MB boundary', () => {
      const valid = validateSubmissionFile({ name: 'erd-diagram.docx', size: MAX_SUBMISSION_BYTES })
      expect(valid).toEqual({
        outcome: 'valid',
        ok: true,
        fileName: 'erd-diagram.docx',
        fileSize: '20.0 MB',
        extension: 'docx',
      })
    })
  })

  describe('ensureStudentRecord', () => {
    it('returns an existing student row or creates one for student users only', async () => {
      const { db, fetcher } = createMockDb()
      const found = await ensureStudentRecord(studentUser, db.students, fetcher)
      expect(found.id).toBe('stu-001')
      expect(fetcher).not.toHaveBeenCalled()

      const instructor = await ensureStudentRecord({ id: 99, role: 'instructor' }, db.students, fetcher)
      expect(instructor).toBeNull()

      const created = await ensureStudentRecord({ id: 55, name: 'Leo Cruz', role: 'student' }, db.students, fetcher)
      expect(created).toEqual({ id: 'stu-002', userId: 55, name: 'Leo Cruz' })
      expect(fetcher).toHaveBeenCalledWith('students', expect.objectContaining({ method: 'POST' }))
    })
  })

  describe('submitStudentAssignment end-to-end rules', () => {
    const validFile = { name: 'erd-project.pdf', size: 420 * 1024 }

    it('denies unauthenticated or non-student sessions with SESSION_REQUIRED', async () => {
      const { fetcher } = createMockDb()
      const noAuth = await submitStudentAssignment({ assignmentId: 'a-1', file: validFile, authUser: null, fetcher, skipSideEffects: true })
      expect(noAuth).toMatchObject({ ok: false, code: 'SESSION_REQUIRED', canRetry: false })

      const wrongRole = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: { id: 99, role: 'instructor' },
        fetcher,
        skipSideEffects: true,
      })
      expect(wrongRole).toMatchObject({ ok: false, code: 'SESSION_REQUIRED', canRetry: false })
    })

    it('denies missing assignment IDs or deleted server assignments with ASSIGNMENT_NOT_FOUND', async () => {
      const { fetcher } = createMockDb()
      const blankId = await submitStudentAssignment({ assignmentId: '', file: validFile, authUser: studentUser, fetcher, skipSideEffects: true })
      expect(blankId).toMatchObject({ ok: false, code: 'ASSIGNMENT_NOT_FOUND', canRetry: false })

      const unknownId = await submitStudentAssignment({ assignmentId: 'a-404', file: validFile, authUser: studentUser, fetcher, skipSideEffects: true })
      expect(unknownId).toMatchObject({ ok: false, code: 'ASSIGNMENT_NOT_FOUND', canRetry: false })
    })

    it('denies submissions when student is not enrolled or course is archived', async () => {
      const notEnrolledDb = createMockDb({ enrollments: [] })
      const notEnrolled = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: notEnrolledDb.fetcher,
        skipSideEffects: true,
      })
      expect(notEnrolled).toMatchObject({ ok: false, code: 'NOT_ENROLLED', canRetry: false })

      const archivedDb = createMockDb({
        courses: [{ id: 'c-1', code: 'IT202', name: 'Database Systems', archived: true }],
      })
      const archived = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: archivedDb.fetcher,
        skipSideEffects: true,
      })
      expect(archived).toMatchObject({ ok: false, code: 'COURSE_ARCHIVED', canRetry: false })
    })

    it('locks graded and already-submitted coursework against duplicate uploads', async () => {
      const gradedDb = createMockDb({
        submissions: [{ id: 's-1', assignmentId: 'a-1', studentId: 'stu-001', status: 'graded', score: 94 }],
      })
      const graded = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: gradedDb.fetcher,
        skipSideEffects: true,
      })
      expect(graded).toMatchObject({ ok: false, code: 'ALREADY_GRADED', canRetry: false })

      const submittedDb = createMockDb({
        submissions: [{ id: 's-1', assignmentId: 'a-1', studentId: 'stu-001', status: 'submitted' }],
      })
      const alreadySubmitted = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: submittedDb.fetcher,
        skipSideEffects: true,
      })
      expect(alreadySubmitted).toMatchObject({ ok: false, code: 'ALREADY_SUBMITTED', canRetry: false })
    })

    it('returns retryable SERVER_ERROR on fetch failure or save failure', async () => {
      const brokenFetch = vi.fn().mockRejectedValue(new Error('Network down'))
      const netFail = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: brokenFetch,
        skipSideEffects: true,
      })
      expect(netFail).toMatchObject({ ok: false, code: 'SERVER_ERROR', canRetry: true })

      const { fetcher } = createMockDb()
      const saveBroken = vi.fn(async (res, opts) => {
        if (opts?.method === 'POST') throw new Error('500 Write Failed')
        return fetcher(res, opts)
      })
      const saveFail = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        authUser: studentUser,
        fetcher: saveBroken,
        skipSideEffects: true,
      })
      expect(saveFail).toMatchObject({ ok: false, code: 'SERVER_ERROR', codeLabel: 'SAVE FAILED', canRetry: true })
    })

    it('POSTs a new on-time submission, invokes onAfterSave, and builds a full receipt', async () => {
      const { db, fetcher } = createMockDb()
      const onAfterSave = vi.fn()

      const res = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: validFile,
        note: '  Completed all 3NF tables  ',
        authUser: studentUser,
        fetcher,
        now: new Date('2026-10-18T10:00:00Z'),
        skipSideEffects: true,
        onAfterSave,
      })

      expect(res.ok).toBe(true)
      expect(res.code).toBe('SUBMITTED_ON_TIME')
      expect(res.isLate).toBe(false)
      expect(res.isResubmission).toBe(false)
      expect(onAfterSave).toHaveBeenCalledTimes(1)
      expect(db.submissions).toHaveLength(1)
      expect(res.receipt).toMatchObject({
        assignmentId: 'a-1',
        assignmentTitle: 'ERD Project',
        courseCode: 'IT202',
        fileName: 'erd-project.pdf',
        status: 'submitted',
        statusLabel: 'Submitted On Time',
        note: 'Completed all 3NF tables',
      })
    })

    it('PATCHes an existing needs-revision submission after the due date as a late resubmission and clears draft grading fields', async () => {
      const { db, fetcher } = createMockDb({
        submissions: [
          {
            id: '77',
            assignmentId: 'a-1',
            studentId: 'stu-001',
            status: 'needs-revision',
            submittedAt: '2026-10-15T09:00:00Z',
            draftScore: 70,
            draftFeedback: 'Add foreign keys',
          },
        ],
      })

      const res = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: { name: 'erd-v2.pdf', size: 512 * 1024 },
        note: 'Added foreign key constraints',
        authUser: studentUser,
        fetcher,
        now: new Date('2026-10-22T12:00:00Z'), // Past Oct 20 dueDate
        skipSideEffects: true,
      })

      expect(res.ok).toBe(true)
      expect(res.code).toBe('SUBMITTED_LATE')
      expect(res.isLate).toBe(true)
      expect(res.isResubmission).toBe(true)
      expect(res.title).toBe('Resubmission Successful')
      expect(db.submissions[0]).toMatchObject({
        id: '77',
        status: 'late',
        fileName: 'erd-v2.pdf',
        draftScore: null,
        draftFeedback: null,
      })
    })

    it('streams real File/Blob (.docx, .doc, .pdf) attachments via multipart FormData to assignments/:id/submissions', async () => {
      const { db } = createMockDb()
      let capturedEndpoint = ''
      let capturedFormData = null

      const multipartFetcher = vi.fn(async (resource, options = {}) => {
        const method = (options.method || 'GET').toUpperCase()
        if (method === 'GET') return db[resource]
        if (method === 'POST' && resource === 'assignments/a-1/submissions') {
          capturedEndpoint = resource
          capturedFormData = options.body
          return {
            id: 301,
            assignmentId: 'a-1',
            studentId: 'stu-001',
            fileName: 'Capstone_Paper.docx',
            filePath: 'uploads/submissions/uuid-paper.docx',
            fileSize: '18 KB',
            pages: 3,
            note: 'Uploaded Word DOCX manuscript',
            submittedAt: '2026-10-18T11:30:00Z',
            status: 'submitted',
          }
        }
        throw new Error(`Unexpected call: ${method} ${resource}`)
      })

      const docxFile = new File(['PK\x03\x04 sample docx bytes'], 'Capstone_Paper.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })

      const res = await submitStudentAssignment({
        assignmentId: 'a-1',
        file: docxFile,
        note: '  Uploaded Word DOCX manuscript  ',
        authUser: studentUser,
        fetcher: multipartFetcher,
        now: new Date('2026-10-18T11:30:00Z'),
        skipSideEffects: true,
      })

      expect(res.ok).toBe(true)
      expect(capturedEndpoint).toBe('assignments/a-1/submissions')
      expect(capturedFormData).toBeInstanceOf(FormData)
      expect(capturedFormData.get('file')).toBeInstanceOf(File)
      expect(capturedFormData.get('note')).toBe('Uploaded Word DOCX manuscript')
      expect(res.submission).toMatchObject({
        id: 301,
        fileName: 'Capstone_Paper.docx',
        filePath: 'uploads/submissions/uuid-paper.docx',
        pages: 3,
      })
    })
  })
})
