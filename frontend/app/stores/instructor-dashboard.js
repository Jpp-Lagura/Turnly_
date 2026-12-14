import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { formatDocumentTypeLabel } from '~/utils/student-submission'
import { recordTransaction } from '~/utils/transactions'
import {
  fetchTables,
  formatCourseBanner,
  formatDueLabel,
  formatFullDateTime,
  formatShortDateTime,
  initialsOf,
  pickFeedback,
  pickInstructorCourse,
  toInstructorSubmissionStatus,
} from '~/utils/db'
import {
  buildSubmissionRubricRows,
  evaluateRubricEntry,
  normalizeAssignmentRubric,
  sumRubricMax,
  syncSubmissionFeedback,
  syncSubmissionRubricScores,
} from '~/utils/rubrics'

const EVENTS_KEY = 'turnly:instructor-calendar-events'

function readLocalEvents() {
  if (!import.meta.client) return []
  try {
    const raw = localStorage.getItem(EVENTS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const useInstructorDashboardStore = defineStore('instructor-dashboard', {
  state: () => ({
    loaded: false,
    facultyId: null,
    user: { greetingName: 'Instructor' },
    today: { label: '', year: 2026, month: 11, day: 1 },
    course: { id: null, code: '', title: '', term: '', section: '', students: 0 },
    overviewLabel: '',
    assignments: [],
    reviewMeta: {},
    submissions: [],
    calendar: { deadlines: [] },
    calendarEvents: [],
    assignmentDeadlines: [],
    calendarYear: null,
    calendarMonth: null,
    footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
    selectedId: null,
    drafts: {}, // { [submissionId]: { score, feedback } }
    toast: ''
  }),

  getters: {
    pending: (s) => s.submissions.filter((x) => x.status === 'needs-review'),
    toReviewCount() { return this.pending.length },
    selected() { return this.submissions.find((x) => x.id === this.selectedId) ?? null },
    position() { return this.pending.findIndex((x) => x.id === this.selectedId) + 1 },
    draft() {
      const sel = this.selected
      if (!sel) return { rubricRows: [], feedback: '' }
      return this.drafts[sel.id] ?? {
        rubricRows: sel.rubricRows || [],
        feedback: sel.feedback ?? '',
      }
    },
    primaryAssignment: (s) => s.assignments.find((a) => a.primary) ?? s.assignments[0] ?? null,

    stats() {
      const a = this.primaryAssignment
      if (!a) {
        return [
          { id: 'students', label: 'Students', value: this.course.students, hint: 'Enrolled students', icon: 'Users', tone: 'neutral' },
          { id: 'submissions', label: 'Submissions', value: 0, hint: '0% submission rate', icon: 'Copy', tone: 'neutral' },
          { id: 'review', label: 'To Review', value: 0, hint: 'Ready for your feedback', icon: 'ClipboardCheck', tone: 'neutral' },
          { id: 'graded', label: 'Graded', value: 0, hint: 'Published to students', icon: 'CheckCircle2', tone: 'success' }
        ]
      }
      const rate = a.total ? Math.round((a.submitted / a.total) * 100) : 0
      return [
        { id: 'students', label: 'Students', value: this.course.students, hint: `${Math.max(0, a.total - a.submitted)} yet to submit`, icon: 'Users', tone: 'neutral' },
        { id: 'submissions', label: 'Submissions', value: a.submitted, hint: `${rate}% submission rate`, icon: 'Copy', tone: 'neutral' },
        { id: 'review', label: 'To Review', value: this.toReviewCount, hint: 'Ready for your feedback', icon: 'ClipboardCheck', tone: 'neutral' },
        { id: 'graded', label: 'Graded', value: a.graded, hint: 'Published to students', icon: 'CheckCircle2', tone: 'success' }
      ]
    },

    activeCalendarYear() {
      return this.calendarYear ?? this.today.year
    },
    activeCalendarMonth() {
      return this.calendarMonth ?? this.today.month
    },
    monthLabel() {
      const year = this.activeCalendarYear
      const month = this.activeCalendarMonth
      return new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
    },
    calendarCells() {
      const year = this.activeCalendarYear
      const month = this.activeCalendarMonth
      const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7 // Monday-first
      const days = new Date(year, month, 0).getDate()
      return [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
    },
    calendarDeadlines() {
      const year = this.activeCalendarYear
      const month = this.activeCalendarMonth
      const prefix = `${year}-${String(month).padStart(2, '0')}-`
      const days = new Set()

      for (const a of this.assignmentDeadlines) {
        const datePart = String(a.dueAt || '').split('T')[0]
        if (datePart.startsWith(prefix)) days.add(Number(datePart.slice(8, 10)))
      }
      for (const ev of this.calendarEvents) {
        if (String(ev.date || '').startsWith(prefix)) days.add(Number(ev.date.slice(8, 10)))
      }
      if (!days.size && year === this.today.year && month === this.today.month) {
        for (const d of this.calendar.deadlines || []) days.add(d)
      }
      return [...days]
    }
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const auth = useAuthStore()
      const { courses, assignments, submissions, students, enrollments, faculty, rubricScores, feedback } = await fetchTables([
        'courses',
        'assignments',
        'submissions',
        'students',
        'enrollments',
        'faculty',
        'rubricScores',
        'feedback',
      ])

      const primaryCourse = pickInstructorCourse(courses, auth.user, faculty)
      this.facultyId = primaryCourse?.facultyId ?? null
      const courseId = primaryCourse?.id
      const enrolledIds = new Set(
        enrollments
          .filter((e) => String(e.courseId) === String(courseId))
          .map((e) => String(e.studentId))
      )
      const enrolledStudents = students.filter((s) => enrolledIds.has(String(s.id)))
      const studentById = new Map(students.map((s) => [String(s.id), s]))
      const totalStudents = enrolledStudents.length

      const courseAssignments = assignments
        .filter((a) => String(a.courseId) === String(courseId))
        .sort((a, b) => String(b.dueDate).localeCompare(String(a.dueDate)))

      const mappedAssignments = courseAssignments.map((a, idx) => {
        const subs = submissions.filter((s) => String(s.assignmentId) === String(a.id))
        const submittedCount = subs.filter((s) => toInstructorSubmissionStatus(s.status) !== 'missing').length
        const gradedCount = subs.filter((s) => toInstructorSubmissionStatus(s.status) === 'graded').length
        const rubric = normalizeAssignmentRubric(a)
        const points = sumRubricMax(rubric) || (a.maxPoints ?? 100)
        return {
          id: a.id,
          title: a.title,
          due: formatDueLabel(a.dueDate),
          dueAt: a.dueDate,
          points,
          rubric,
          submitted: submittedCount,
          total: totalStudents,
          graded: gradedCount,
          status: 'Published',
          primary: idx === 0,
        }
      })

      const primaryAssign = mappedAssignments[0] ?? null
      const primarySubs = primaryAssign
        ? submissions.filter((s) => String(s.assignmentId) === String(primaryAssign.id))
        : []

      const mappedSubmissions = primarySubs
        .map((s) => {
          const st = studentById.get(String(s.studentId))
          const name = st?.name || 'Student'
          const status = toInstructorSubmissionStatus(s.status)
          const file = s.fileName || `${name.replace(/\s+/g, '')}_Submission.pdf`
          const ext = formatDocumentTypeLabel(file)
          const savedRows = Array.isArray(s.draftRubricScores) && s.draftRubricScores.length
            ? s.draftRubricScores
            : rubricScores.filter((r) => String(r.submissionId) === String(s.id))
          const fb = pickFeedback(feedback, s.id, 'submissions')
          return {
            id: s.id,
            submissionId: s.id,
            studentId: s.studentId,
            assignmentId: s.assignmentId,
            name,
            studentName: name,
            initials: initialsOf(name),
            submittedAt: formatFullDateTime(s.submittedAt),
            short: formatShortDateTime(s.submittedAt),
            format: ext,
            file,
            filePath: s.filePath || '',
            size: s.fileSize || '',
            pages: s.pages ?? null,
            note: s.note || '',
            status,
            score: s.score ?? null,
            draftScore: s.draftScore ?? null,
            feedback: s.draftFeedback ?? fb?.comment ?? '',
            rubricRows: buildSubmissionRubricRows(
              primaryAssign?.rubric || [],
              savedRows,
              status === 'graded' ? s.score : s.draftScore
            ),
          }
        })
        .filter((s) => s.status !== 'missing')

      const now = new Date()
      this.user = { greetingName: auth.user?.name || 'Instructor' }
      this.today = {
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
        label: now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
      }
      this.course = formatCourseBanner(primaryCourse, totalStudents)
      this.overviewLabel = primaryAssign
        ? `${primaryAssign.title} · Submission overview`
        : `${this.course.code} · Submission overview`
      this.assignments = mappedAssignments
      this.reviewMeta = {
        assignment: primaryAssign?.title || 'Assignment',
        course: this.course.code,
        due: primaryAssign?.due || '',
        maxPoints: primaryAssign?.points ?? 100,
        listSubtitle: `${primaryAssign?.title || 'Submissions'} · Oldest first`,
        feedbackPlaceholder: 'Clear structure and thoughtful analysis. Add a brief explanation of key decisions.',
        scorePlaceholder: '90',
      }
      this.submissions = mappedSubmissions
      this.drafts = {}
      this.calendarEvents = readLocalEvents()
      this.assignmentDeadlines = mappedAssignments
      this.calendarYear = now.getFullYear()
      this.calendarMonth = now.getMonth() + 1
      this.selectedId = this.pending[0]?.id ?? this.submissions[0]?.id ?? null
      this.loaded = true
    },

    prevCalendarMonth() {
      if (this.activeCalendarMonth === 1) {
        this.calendarMonth = 12
        this.calendarYear = this.activeCalendarYear - 1
      } else {
        this.calendarMonth = this.activeCalendarMonth - 1
      }
    },

    nextCalendarMonth() {
      if (this.activeCalendarMonth === 12) {
        this.calendarMonth = 1
        this.calendarYear = this.activeCalendarYear + 1
      } else {
        this.calendarMonth = this.activeCalendarMonth + 1
      }
    },

    select(id) { this.selectedId = id },
    setDraft(patch) {
      this.drafts[this.selectedId] = { ...this.draft, ...patch }
    },
    saveDraft() {
      const sub = this.selected
      if (!sub) return
      const rows = this.draft.rubricRows || sub.rubricRows || []
      const check = evaluateRubricEntry(rows)
      if (!check.valid) return this.flash(check.error)

      const maxPts = this.primaryAssignment?.points ?? 100
      const cleanRows = rows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      const comment = this.draft.feedback ?? ''
      sub.draftScore = check.total
      sub.feedback = comment
      sub.rubricRows = buildSubmissionRubricRows(this.primaryAssignment?.rubric || [], cleanRows)

      void apiFetch(`submissions/${sub.id}`, {
        method: 'PATCH',
        body: { draftScore: check.total, draftRubricScores: cleanRows, draftFeedback: comment },
      }).catch(() => {})

      const auth = useAuthStore()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Saved draft score (${check.total}/${maxPts}) for ${sub.name}`,
        status: 'Pending',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
      })
      this.flash('Draft saved')
    },
    publishGrade() {
      if (!this.selected) return
      const rows = this.draft.rubricRows || this.selected.rubricRows || []
      const check = evaluateRubricEntry(rows)
      if (!check.valid) return this.flash(check.error)

      const maxPts = this.primaryAssignment?.points ?? 100
      const cleanRows = rows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      const comment = this.draft.feedback ?? ''
      const i = this.pending.findIndex((x) => x.id === this.selectedId)
      const target = this.selected
      const wasGraded = target.status === 'graded'
      target.status = 'graded'
      target.score = check.total
      target.draftScore = null
      target.feedback = comment
      target.rubricRows = buildSubmissionRubricRows(this.primaryAssignment?.rubric || [], cleanRows)
      if (this.primaryAssignment && !wasGraded) this.primaryAssignment.graded += 1

      void apiFetch(`submissions/${target.id}`, {
        method: 'PATCH',
        body: { status: 'graded', score: check.total, draftScore: null, draftRubricScores: null, draftFeedback: null },
      }).catch(() => {})
      void syncSubmissionRubricScores(apiFetch, target.id, cleanRows)
      void syncSubmissionFeedback(apiFetch, { submissionId: target.id, facultyId: this.facultyId, comment })

      const auth = useAuthStore()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Published grade (${check.total}/${maxPts}) for ${target.name} in ${this.course?.code || 'course'}`,
        status: 'Success',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
        timeline: [
          { title: 'Rubric scored', detail: `Scored ${check.total} / ${maxPts} for ${target.name}`, actor: auth.user?.name || 'Instructor', status: 'Success' },
          { title: 'Grade released', detail: 'Student gradebook updated', actor: 'Turnly Gradebook', status: 'Success' },
        ],
      })

      this.selectedId = (this.pending[i] ?? this.pending[0])?.id ?? null
      this.flash('Grade published')
    },
    flash(msg) {
      this.toast = msg
      setTimeout(() => (this.toast = ''), 2200)
    }
  }
})
