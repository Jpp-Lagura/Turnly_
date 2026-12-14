import { apiFetch } from '~/utils/api'
import { nextAutoId, resolveStudentRecord } from '~/utils/db'
import { recordTransaction } from '~/utils/transactions'
import { logActivity } from '~/utils/activity-logs'

export const MAX_SUBMISSION_BYTES = 20 * 1024 * 1024

export const ALLOWED_SUBMISSION_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'jpg',
  'jpeg',
  'png',
  'zip',
]

export const ALLOWED_SUBMISSION_ACCEPT = ALLOWED_SUBMISSION_EXTENSIONS.map((ext) => `.${ext}`).join(',')
export const ALLOWED_SUBMISSION_LABEL = 'PDF, DOC, DOCX, PPT, PPTX, JPG, PNG, or ZIP'

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function extractFileExtension(fileName = '') {
  const clean = String(fileName || '').trim()
  const lastDot = clean.lastIndexOf('.')
  if (lastDot <= 0 || lastDot === clean.length - 1) return ''
  return clean.slice(lastDot + 1).toLowerCase()
}

export function formatDocumentTypeLabel(fileName = '') {
  const ext = extractFileExtension(fileName)
  if (!ext) return 'Document'
  return ext.toUpperCase()
}

export function buildDeniedResult({
  code,
  codeLabel,
  message,
  guidance,
  canRetry = true,
  assignmentTitle = '',
  courseCode = '',
  courseName = '',
  fileName = '',
  fileSize = '',
}) {
  return {
    outcome: 'denied',
    ok: false,
    code,
    codeLabel,
    title: 'Submission Denied',
    message,
    guidance,
    canRetry,
    assignmentTitle,
    courseCode,
    courseName,
    fileName,
    fileSize,
  }
}

export function validateSubmissionFile(file, meta = {}) {
  const baseMeta = {
    assignmentTitle: meta.assignmentTitle || '',
    courseCode: meta.courseCode || '',
    courseName: meta.courseName || '',
  }

  if (!file || !String(file.name || '').trim()) {
    return buildDeniedResult({
      ...baseMeta,
      code: 'NO_FILE',
      codeLabel: 'NO FILE ATTACHED',
      message: 'No coursework file was attached to this submission.',
      guidance: `Select or drag and drop a ${ALLOWED_SUBMISSION_LABEL} file under 20 MB before submitting.`,
      canRetry: true,
    })
  }

  const fileName = String(file.name).trim()
  const hasNumericSize = typeof file.size === 'number' && Number.isFinite(file.size)
  const formattedSize = hasNumericSize ? formatFileSize(file.size) : String(file.fileSize || '')

  if (hasNumericSize && file.size <= 0) {
    return buildDeniedResult({
      ...baseMeta,
      fileName,
      fileSize: '0 B',
      code: 'EMPTY_FILE',
      codeLabel: 'EMPTY FILE (0 B)',
      message: `"${fileName}" is empty (0 bytes) and cannot be accepted.`,
      guidance: 'Save or export your document again so it contains content, then attach the updated file.',
      canRetry: true,
    })
  }

  const ext = extractFileExtension(fileName)
  if (!ext || !ALLOWED_SUBMISSION_EXTENSIONS.includes(ext)) {
    const shownExt = ext ? `.${ext}` : 'unknown extension'
    return buildDeniedResult({
      ...baseMeta,
      fileName,
      fileSize: formattedSize,
      code: 'INVALID_FORMAT',
      codeLabel: 'UNSUPPORTED FILE FORMAT',
      message: `"${fileName}" (${shownExt}) is not an accepted file type.`,
      guidance: `Convert or archive your work as ${ALLOWED_SUBMISSION_LABEL} (maximum 20 MB).`,
      canRetry: true,
    })
  }

  if (hasNumericSize && file.size > MAX_SUBMISSION_BYTES) {
    return buildDeniedResult({
      ...baseMeta,
      fileName,
      fileSize: formattedSize,
      code: 'FILE_TOO_LARGE',
      codeLabel: 'FILE EXCEEDS 20 MB LIMIT',
      message: `"${fileName}" (${formattedSize}) exceeds the 20 MB maximum upload size.`,
      guidance: 'Compress images or package a smaller archive under 20 MB and try again.',
      canRetry: true,
    })
  }

  return {
    outcome: 'valid',
    ok: true,
    fileName,
    fileSize: formattedSize || '1.0 MB',
    extension: ext,
  }
}

export async function ensureStudentRecord(authUser, studentsList = [], fetcher = apiFetch) {
  if (!authUser || authUser.id == null) return null

  const existing = resolveStudentRecord(studentsList, authUser.id)
  if (existing) return existing

  if (authUser.role && authUser.role !== 'student') return null

  const payload = {
    id: nextAutoId(studentsList, 'stu-', 3),
    userId: authUser.id,
    name: String(authUser.name || 'Student').trim() || 'Student',
  }

  const created = await fetcher('students', {
    method: 'POST',
    body: payload,
  })
  const record = created && typeof created === 'object' ? created : payload
  studentsList.push(record)
  return record
}

/**
 * Validates, persists (`POST` or `PATCH /api/submissions`), logs activity/transaction,
 * and returns a structured `{ outcome: 'success' | 'denied', ... }` result for the modal UI.
 */
export async function submitStudentAssignment({
  assignmentId,
  file,
  note = '',
  assignmentMeta = {},
  authUser,
  fetcher = apiFetch,
  now = new Date(),
  skipSideEffects = false,
  onAfterSave = null,
} = {}) {
  const fallbackMeta = {
    assignmentTitle: assignmentMeta?.title || assignmentMeta?.assignment || '',
    courseCode: assignmentMeta?.courseCode || assignmentMeta?.course || '',
    courseName: assignmentMeta?.courseName || '',
  }

  if (!authUser || authUser.id == null) {
    return buildDeniedResult({
      ...fallbackMeta,
      code: 'SESSION_REQUIRED',
      codeLabel: 'SESSION EXPIRED',
      message: 'Your student session could not be verified.',
      guidance: 'Sign in again with your student account to submit coursework.',
      canRetry: false,
    })
  }

  const fileCheck = validateSubmissionFile(file, fallbackMeta)
  if (!fileCheck.ok) {
    return fileCheck
  }

  if (assignmentId == null || String(assignmentId).trim() === '') {
    return buildDeniedResult({
      ...fallbackMeta,
      fileName: fileCheck.fileName,
      fileSize: fileCheck.fileSize,
      code: 'ASSIGNMENT_NOT_FOUND',
      codeLabel: 'ASSIGNMENT NOT FOUND',
      message: 'The selected assignment could not be identified.',
      guidance: 'Refresh your assignments list and select the assignment again.',
      canRetry: false,
    })
  }

  let assignments
  let courses
  let enrollments
  let students
  let submissions

  try {
    const results = await Promise.all([
      fetcher('assignments'),
      fetcher('courses'),
      fetcher('enrollments'),
      fetcher('students'),
      fetcher('submissions'),
    ])
    assignments = Array.isArray(results[0]) ? results[0] : []
    courses = Array.isArray(results[1]) ? results[1] : []
    enrollments = Array.isArray(results[2]) ? results[2] : []
    students = Array.isArray(results[3]) ? results[3] : []
    submissions = Array.isArray(results[4]) ? results[4] : []
  } catch {
    return buildDeniedResult({
      ...fallbackMeta,
      fileName: fileCheck.fileName,
      fileSize: fileCheck.fileSize,
      code: 'SERVER_ERROR',
      codeLabel: 'CONNECTION ERROR',
      message: 'Unable to reach the submission server right now.',
      guidance: 'Your note has been kept. Check your connection and click Try Again.',
      canRetry: true,
    })
  }

  const assignment = assignments.find((a) => String(a.id) === String(assignmentId))
  if (!assignment) {
    return buildDeniedResult({
      ...fallbackMeta,
      fileName: fileCheck.fileName,
      fileSize: fileCheck.fileSize,
      code: 'ASSIGNMENT_NOT_FOUND',
      codeLabel: 'ASSIGNMENT UNAVAILABLE',
      message: 'This assignment no longer exists or was removed by your instructor.',
      guidance: 'Return to your Assignments list to view active coursework.',
      canRetry: false,
    })
  }

  const course = courses.find((c) => String(c.id) === String(assignment.courseId)) || null
  const contextMeta = {
    assignmentTitle: assignment.title || fallbackMeta.assignmentTitle || 'Assignment',
    courseCode: course?.code || fallbackMeta.courseCode || '',
    courseName: course?.name || fallbackMeta.courseName || '',
    fileName: fileCheck.fileName,
    fileSize: fileCheck.fileSize,
  }

  let student
  try {
    student = await ensureStudentRecord(authUser, students, fetcher)
  } catch {
    return buildDeniedResult({
      ...contextMeta,
      code: 'SERVER_ERROR',
      codeLabel: 'PROFILE SYNC ERROR',
      message: 'Could not verify your student enrollment profile.',
      guidance: 'Your note has been preserved. Please try submitting again.',
      canRetry: true,
    })
  }

  if (!student) {
    return buildDeniedResult({
      ...contextMeta,
      code: 'SESSION_REQUIRED',
      codeLabel: 'STUDENT ACCOUNT REQUIRED',
      message: 'Only active student accounts can submit coursework.',
      guidance: 'Sign in with a student account enrolled in this course.',
      canRetry: false,
    })
  }

  const isEnrolled = enrollments.some(
    (e) => String(e.studentId) === String(student.id) && String(e.courseId) === String(assignment.courseId)
  )
  if (!isEnrolled) {
    return buildDeniedResult({
      ...contextMeta,
      code: 'NOT_ENROLLED',
      codeLabel: 'NOT ENROLLED IN COURSE',
      message: `You are not currently enrolled in ${course?.code || 'this course'}.`,
      guidance: 'Enroll in the course from the Course Catalog or contact your instructor.',
      canRetry: false,
    })
  }

  if (course?.archived) {
    return buildDeniedResult({
      ...contextMeta,
      code: 'COURSE_ARCHIVED',
      codeLabel: 'COURSE ARCHIVED',
      message: `${course.code} (${course.name}) is archived and closed to new submissions.`,
      guidance: 'Contact your instructor if you were granted an academic extension.',
      canRetry: false,
    })
  }

  const existing = submissions.find(
    (s) => String(s.assignmentId) === String(assignment.id) && String(s.studentId) === String(student.id)
  )

  if (existing?.status === 'graded') {
    return buildDeniedResult({
      ...contextMeta,
      code: 'ALREADY_GRADED',
      codeLabel: 'GRADED & LOCKED',
      message: `"${assignment.title}" has already been graded (${existing.score ?? '—'}/${assignment.maxPoints ?? 100}) and is locked.`,
      guidance: 'Graded submissions cannot be overwritten. Reach out to your instructor if a reassessment is needed.',
      canRetry: false,
    })
  }

  if (existing && ['submitted', 'late'].includes(existing.status)) {
    return buildDeniedResult({
      ...contextMeta,
      code: 'ALREADY_SUBMITTED',
      codeLabel: 'ALREADY SUBMITTED',
      message: `Your submission for "${assignment.title}" is already on file and awaiting instructor review.`,
      guidance: 'Resubmission becomes available automatically if your instructor requests a revision.',
      canRetry: false,
    })
  }

  const nowDate = now instanceof Date ? now : new Date(now)
  const nowIso = nowDate.toISOString()
  const dueMs = assignment.dueDate ? new Date(assignment.dueDate).getTime() : NaN
  const isLateSubmission = Number.isFinite(dueMs) ? nowDate.getTime() > dueMs : false
  const nextStatus = isLateSubmission ? 'late' : 'submitted'
  const isResubmission = Boolean(existing && (existing.submittedAt || existing.status === 'needs-revision'))
  const cleanNote = String(note || '').trim() || null

  let savedSubmission
  const isBinaryFile = typeof Blob !== 'undefined' && file instanceof Blob
  try {
    if (isBinaryFile) {
      const formData = new FormData()
      formData.append('file', file, fileCheck.fileName)
      if (cleanNote) {
        formData.append('note', cleanNote)
      }
      const uploaded = await fetcher(
        `assignments/${encodeURIComponent(assignment.id)}/submissions`,
        {
          method: 'POST',
          body: formData,
        }
      )
      const rawRecord =
        uploaded?.submission && typeof uploaded.submission === 'object'
          ? { ...uploaded.submission, ...uploaded }
          : (uploaded && typeof uploaded === 'object' ? uploaded : {})
      savedSubmission = {
        ...(existing || {}),
        id: rawRecord.id ?? rawRecord.submissionId ?? existing?.id ?? nextAutoId(submissions),
        studentId: rawRecord.studentId ?? student.id,
        assignmentId: rawRecord.assignmentId ?? assignment.id,
        status: String(rawRecord.status || nextStatus).toLowerCase(),
        submittedAt: rawRecord.submittedAt || nowIso,
        fileName: rawRecord.fileName || fileCheck.fileName,
        filePath: rawRecord.filePath ?? null,
        fileSize: rawRecord.fileSize || fileCheck.fileSize,
        pages: rawRecord.pages ?? null,
        note: rawRecord.note ?? cleanNote,
        score: null,
        draftScore: null,
        draftRubricScores: null,
        draftFeedback: null,
      }
    } else if (existing) {
      const patchBody = {
        status: nextStatus,
        submittedAt: nowIso,
        fileName: fileCheck.fileName,
        fileSize: fileCheck.fileSize,
        note: cleanNote,
        draftScore: null,
        draftRubricScores: null,
        draftFeedback: null,
      }
      const updated = await fetcher(`submissions/${existing.id}`, {
        method: 'PATCH',
        body: patchBody,
      })
      savedSubmission = updated && typeof updated === 'object'
        ? { ...existing, ...patchBody, ...updated }
        : { ...existing, ...patchBody }
    } else {
      const createBody = {
        id: nextAutoId(submissions),
        studentId: student.id,
        assignmentId: assignment.id,
        status: nextStatus,
        submittedAt: nowIso,
        fileName: fileCheck.fileName,
        fileSize: fileCheck.fileSize,
        score: null,
        draftScore: null,
        pages: null,
        note: cleanNote,
      }
      const created = await fetcher('submissions', {
        method: 'POST',
        body: createBody,
      })
      savedSubmission = created && typeof created === 'object'
        ? { ...createBody, ...created }
        : createBody
    }
  } catch {
    return buildDeniedResult({
      ...contextMeta,
      code: 'SERVER_ERROR',
      codeLabel: 'SAVE FAILED',
      message: 'Your coursework could not be saved to the database.',
      guidance: 'Your note has been kept. Click Try Again to resend your submission.',
      canRetry: true,
    })
  }

  const courseLabel = course ? `${course.code} · ${course.name}` : (contextMeta.courseCode || 'Course')
  const verbLabel = isResubmission ? 'Resubmitted' : 'Submitted'

  if (!skipSideEffects) {
    void recordTransaction({
      type: 'Submission',
      actor: authUser.name || student.name || 'Student',
      actorRole: 'Student',
      actorEmail: authUser.email || '',
      userId: authUser.id ?? null,
      description: `${verbLabel} ${assignment.title}${course ? ` in ${course.code}` : ''}`,
      status: 'Success',
      course: courseLabel,
      timeline: [
        {
          title: 'Attachment validated',
          detail: `Attached ${fileCheck.fileName} (${fileCheck.fileSize})`,
          actor: authUser.name || student.name || 'Student',
          status: 'Success',
        },
        {
          title: isResubmission ? 'Revision recorded' : 'Submission recorded',
          detail: `Saved with status "${isLateSubmission ? 'Submitted Late' : 'Submitted On Time'}"`,
          actor: 'Turnly Worker',
          status: 'Success',
        },
      ],
    }).catch(() => {})

    void logActivity({
      user: authUser,
      activity_type: 'USER_ACTION',
      module: 'Assignments',
      action: isResubmission ? 'RESUBMIT' : 'SUBMIT',
      description: `${verbLabel} ${assignment.title}${course ? ` in ${course.code}` : ''} (${fileCheck.fileName})`,
      reference_id: String(assignment.id),
    }).catch(() => {})
  }

  if (typeof onAfterSave === 'function') {
    await onAfterSave(savedSubmission)
  }

  return {
    outcome: 'success',
    ok: true,
    code: isLateSubmission ? 'SUBMITTED_LATE' : 'SUBMITTED_ON_TIME',
    codeLabel: isLateSubmission ? 'SUBMITTED LATE' : 'SUBMITTED ON TIME',
    title: isResubmission ? 'Resubmission Successful' : 'Submission Successful',
    message: isResubmission
      ? 'Your updated coursework has been saved and sent to your instructor for re-evaluation.'
      : 'Your coursework has been recorded and sent to your instructor for review.',
    isLate: isLateSubmission,
    isResubmission,
    submission: savedSubmission,
    receipt: {
      submissionId: String(savedSubmission.id),
      assignmentId: String(assignment.id),
      assignmentTitle: assignment.title || contextMeta.assignmentTitle,
      courseCode: course?.code || contextMeta.courseCode,
      courseName: course?.name || contextMeta.courseName,
      courseLabel,
      fileName: savedSubmission.fileName,
      fileSize: savedSubmission.fileSize,
      submittedAt: savedSubmission.submittedAt,
      dueDate: assignment.dueDate || null,
      status: savedSubmission.status,
      statusLabel: isLateSubmission ? 'Submitted Late' : 'Submitted On Time',
      note: savedSubmission.note || '',
    },
  }
}
