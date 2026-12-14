import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import {
  fetchTables,
  formatCourseBanner,
  pickFeedback,
  pickInstructorCourse,
  toInstructorSubmissionStatus,
} from '~/utils/db'
import {
  buildSubmissionRubricRows,
  countDistinctOutcomes,
  evaluateRubricEntry,
  normalizeAssignmentRubric,
  sumRubricMax,
  syncSubmissionFeedback,
  syncSubmissionRubricScores,
  validateRubric,
} from '~/utils/rubrics'

const DAY = 864e5
const fmt = (iso) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}

export const SORTS = { due: 'Due date', title: 'Title (A–Z)', submitted: 'Most submitted' }

export const useInstructorAssignmentsStore = defineStore('instructor-assignments', {
  state: () => ({
    loaded: false,
    today: new Date().toISOString().slice(0, 10),
    course: { id: null, students: 0 },
    assignments: [],
    submissions: [],
    footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
    tab: 'all', // 'all' | 'published' | 'draft'
    sort: 'due',
    sortOpen: false,
    search: '',
    modal: null, // { type: 'create' | 'edit' | 'submissions' | 'course', id? }
    toast: ''
  }),

  getters: {
    cards() {
      const todayMs = new Date(`${this.today}T00:00:00`).getTime()
      return this.assignments.map((a) => {
        const needReview = this.submissions.filter(
          (s) => String(s.assignmentId) === String(a.id) && s.status === 'needs-review'
        ).length
        const published = a.status === 'published'
        const dueMs = new Date(a.dueAt).getTime()
        const days = (dueMs - todayMs) / DAY
        const yet = Math.max(0, a.total - a.submitted)
        const done = published && a.total > 0 && a.graded >= a.total

        const pills = [published ? ['Published', 'tl-pill-green'] : ['Draft', 'tl-pill-dark']]
        if (published && !done && days >= 0 && days <= 3) pills.push(['Due Soon', 'tl-pill-amber'])
        if (done) pills.push(['Graded', 'tl-pill-green'])

        let line
        if (!published) line = ['Not visible to students yet', `${a.points} points`]
        else if (needReview) line = [`${needReview} need review`, yet ? `${yet} yet to submit` : 'All submitted', `${a.points} points`]
        else line = [`${a.graded} published grades`, 'No outstanding reviews', `${a.points} points`]

        return {
          ...a, needReview, published, dueMs, pills,
          dueLabel: fmt(a.dueAt),
          pct: a.total ? Math.round((a.submitted / a.total) * 100) : 0,
          line: line.join(' · '),
          primary: !published ? 'Publish assignment' : needReview ? 'Review submissions' : 'View submissions'
        }
      })
    },

    counts() {
      return {
        all: this.assignments.length,
        published: this.assignments.filter((a) => a.status === 'published').length,
        draft: this.assignments.filter((a) => a.status === 'draft').length
      }
    },

    visible() {
      const q = this.search.trim().toLowerCase()
      const todayMs = new Date(`${this.today}T00:00:00`).getTime()
      const list = this.cards.filter((c) => (this.tab === 'all' || c.status === this.tab) && (!q || c.title.toLowerCase().includes(q)))
      const by = {
        due: (a, b) => Math.abs(a.dueMs - todayMs) - Math.abs(b.dueMs - todayMs),
        title: (a, b) => a.title.localeCompare(b.title),
        submitted: (a, b) => b.submitted - a.submitted
      }
      return [...list].sort(by[this.sort])
    },

    topReview() { return [...this.cards].filter((c) => c.published && c.needReview).sort((a, b) => b.needReview - a.needReview)[0] ?? null },

    progress() {
      const top = this.topReview
      if (!top) return null
      const draft = this.submissions.find(
        (s) => String(s.assignmentId) === String(top.id) && s.status === 'needs-review' && s.draftScore != null
      )
      return { id: top.id, title: top.title, points: top.points, count: top.needReview, draft }
    },

    stats() {
      const pub = this.assignments.filter((a) => a.status === 'published')
      const sum = (key) => pub.reduce((n, a) => n + a[key], 0)
      const review = this.cards.filter((c) => c.published).reduce((n, c) => n + c.needReview, 0)
      const graded = pub.filter((a) => a.graded > 0).map((a) => `${a.graded} ${a.unit}`)
      return [
        { id: 'published', label: 'Published assignments', value: pub.length, hint: `Available to all ${this.course.students} students` },
        { id: 'submissions', label: 'Total submissions', value: sum('submitted'), hint: `Across ${sum('total')} expected submissions` },
        { id: 'review', label: 'To review', value: review, hint: this.topReview?.title ?? 'Nothing waiting' },
        { id: 'grades', label: 'Published grades', value: sum('graded'), hint: graded.join(' · ') || 'No grades yet' }
      ]
    },

    modalAssignment() { return this.modal?.id ? this.cards.find((a) => String(a.id) === String(this.modal.id)) ?? null : null },
    modalSubs() {
      return this.modal?.type === 'submissions'
        ? this.submissions.filter((s) => String(s.assignmentId) === String(this.modal.id))
        : []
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
      const totalStudents = enrollments.filter((e) => String(e.courseId) === String(courseId)).length
      const studentById = new Map(students.map((s) => [String(s.id), s]))

      const courseAssignments = assignments.filter((a) => String(a.courseId) === String(courseId))
      const assignIds = new Set(courseAssignments.map((a) => String(a.id)))
      const rubricByAssignId = new Map()

      this.today = new Date().toISOString().slice(0, 10)
      this.course = formatCourseBanner(primaryCourse, totalStudents)
      this.assignments = courseAssignments.map((a) => {
        const subs = submissions.filter((s) => String(s.assignmentId) === String(a.id))
        const submitted = subs.filter((s) => toInstructorSubmissionStatus(s.status) !== 'missing').length
        const graded = subs.filter((s) => toInstructorSubmissionStatus(s.status) === 'graded').length
        const rubric = normalizeAssignmentRubric(a)
        const outcomeCount = countDistinctOutcomes(rubric)
        const points = sumRubricMax(rubric) || (a.maxPoints ?? 100)
        rubricByAssignId.set(String(a.id), rubric)
        return {
          id: a.id,
          title: a.title,
          status: a.status || 'published',
          dueAt: a.dueDate,
          points,
          description: a.description || '',
          rubric,
          outcomeCount,
          submitted,
          total: totalStudents,
          graded,
          unit: 'submissions',
        }
      })

      this.submissions = submissions
        .filter((s) => assignIds.has(String(s.assignmentId)) && toInstructorSubmissionStatus(s.status) !== 'missing')
        .map((s) => {
          const rubric = rubricByAssignId.get(String(s.assignmentId)) || []
          const savedRows = Array.isArray(s.draftRubricScores) && s.draftRubricScores.length
            ? s.draftRubricScores
            : rubricScores.filter((r) => String(r.submissionId) === String(s.id))
          const fb = pickFeedback(feedback, s.id, 'submissions')
          const status = toInstructorSubmissionStatus(s.status)
          return {
            id: s.id,
            assignmentId: s.assignmentId,
            name: studentById.get(String(s.studentId))?.name || 'Student',
            status,
            draftScore: s.draftScore ?? null,
            score: s.score ?? null,
            feedback: s.draftFeedback ?? fb?.comment ?? '',
            rubricRows: buildSubmissionRubricRows(rubric, savedRows, status === 'graded' ? s.score : s.draftScore),
          }
        })

      this.loaded = true
    },

    setTab(t) { this.tab = t },
    setSort(k) { this.sort = k; this.sortOpen = false },
    openModal(type, id = null) { this.modal = { type, id }; this.sortOpen = false },
    closeModal() { this.modal = null },

    createAssignment(form, publish) {
      const title = form.title.trim()
      if (!title || !form.dueAt) return { ok: false, error: 'Add a title and a due date.' }
      const rubricCheck = validateRubric(form.rubric)
      if (!rubricCheck.valid) return { ok: false, error: rubricCheck.error }

      const id = String(Date.now())
      const rubric = normalizeAssignmentRubric({ id, rubric: form.rubric })
      const points = sumRubricMax(rubric)
      const outcomeCount = rubricCheck.outcomeCount
      const description = form.description.trim()
      this.assignments.push({
        id, title, description, dueAt: form.dueAt,
        points, rubric, outcomeCount, status: publish ? 'published' : 'draft',
        submitted: 0, total: this.course.students, graded: 0, unit: 'submissions'
      })
      const parsedCourseId = Number(this.course.id)
      const dueDateIso = (() => {
        const d = new Date(form.dueAt)
        return Number.isNaN(d.getTime()) ? form.dueAt : d.toISOString()
      })()
      void apiFetch('assignments', {
        method: 'POST',
        body: {
          courseId: Number.isInteger(parsedCourseId) && parsedCourseId > 0 ? parsedCourseId : this.course.id,
          title,
          description,
          dueDate: dueDateIso,
          maxPoints: points,
          status: publish ? 'published' : 'draft',
          rubric,
          instructions: [],
          attachments: [],
        },
      })
        .then((created) => {
          if (created?.id != null) {
            const target = this.assignments.find((a) => String(a.id) === String(id))
            if (target) target.id = created.id
          }
        })
        .catch(() => {})
      void logActivity({
        activity_type: 'USER_ACTION',
        module: 'Assignments',
        action: 'CREATE',
        description: `${publish ? 'Published' : 'Saved draft'} assignment "${title}"`,
        reference_id: id,
      })
      this.closeModal()
      this.flash(publish ? 'Assignment published' : 'Draft saved')
      return { ok: true }
    },
    updateAssignment(id, form) {
      const title = form.title.trim()
      if (!title || !form.dueAt) return { ok: false, error: 'Add a title and a due date.' }
      const rubricCheck = validateRubric(form.rubric)
      if (!rubricCheck.valid) return { ok: false, error: rubricCheck.error }

      const target = this.assignments.find((a) => String(a.id) === String(id))
      if (!target) return { ok: false, error: 'Assignment not found.' }
      const rubric = normalizeAssignmentRubric({ id: target.id, rubric: form.rubric })
      const points = sumRubricMax(rubric)
      const outcomeCount = rubricCheck.outcomeCount
      const description = form.description.trim()
      Object.assign(target, { title, description, dueAt: form.dueAt, points, rubric, outcomeCount })

      for (const s of this.submissions) {
        if (String(s.assignmentId) === String(target.id)) {
          s.rubricRows = buildSubmissionRubricRows(rubric, s.rubricRows, s.status === 'graded' ? s.score : s.draftScore)
        }
      }

      const dueDateIso = (() => {
        const d = new Date(form.dueAt)
        return Number.isNaN(d.getTime()) ? form.dueAt : d.toISOString()
      })()
      void apiFetch(`assignments/${target.id}`, {
        method: 'PATCH',
        body: { title, description, dueDate: dueDateIso, maxPoints: points, rubric },
      }).catch(() => {})
      void logActivity({
        activity_type: 'USER_ACTION',
        module: 'Assignments',
        action: 'UPDATE',
        description: `Updated assignment "${title}"`,
        reference_id: String(target.id),
      })
      this.closeModal()
      this.flash('Changes saved')
      return { ok: true }
    },
    togglePublish(id) {
      const a = this.assignments.find((x) => String(x.id) === String(id))
      if (!a) return
      a.status = a.status === 'published' ? 'draft' : 'published'
      void apiFetch(`assignments/${a.id}`, {
        method: 'PATCH',
        body: { status: a.status },
      }).catch(() => {})
      void logActivity({
        activity_type: 'USER_ACTION',
        module: 'Assignments',
        action: 'UPDATE',
        description: a.status === 'published' ? `Published assignment "${a.title}"` : `Moved assignment "${a.title}" to drafts`,
        reference_id: String(a.id),
      })
      this.closeModal()
      this.flash(a.status === 'published' ? 'Assignment published' : 'Moved to drafts')
    },

    saveDraft(subId, rubricRows, feedback = '') {
      const s = this.submissions.find((x) => String(x.id) === String(subId))
      if (!s) return
      const assign = this.assignments.find((a) => String(a.id) === String(s.assignmentId))
      const maxPts = assign?.points ?? 100
      const check = evaluateRubricEntry(rubricRows)
      if (!check.valid) return this.flash(check.error)

      const cleanRows = rubricRows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      s.draftScore = check.total
      s.rubricRows = buildSubmissionRubricRows(assign?.rubric || [], cleanRows)
      s.feedback = feedback
      void apiFetch(`submissions/${s.id}`, {
        method: 'PATCH',
        body: { draftScore: check.total, draftRubricScores: cleanRows, draftFeedback: feedback },
      }).catch(() => {})
      const auth = useAuthStore()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Saved draft grade (${check.total}/${maxPts}) for ${s.name}`,
        status: 'Pending',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
      })
      this.flash('Draft saved')
    },
    publishGrade(subId, rubricRows, feedback = '') {
      const s = this.submissions.find((x) => String(x.id) === String(subId))
      if (!s) return
      const assign = this.assignments.find((a) => String(a.id) === String(s.assignmentId))
      const maxPts = assign?.points ?? 100
      const check = evaluateRubricEntry(rubricRows)
      if (!check.valid) return this.flash(check.error)

      const prevStatus = s.status
      const prevScore = s.score ?? null
      const wasGraded = s.status === 'graded'
      const cleanRows = rubricRows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      s.status = 'graded'
      s.score = check.total
      s.draftScore = null
      s.feedback = feedback
      s.rubricRows = buildSubmissionRubricRows(assign?.rubric || [], cleanRows)
      if (assign && !wasGraded) assign.graded += 1

      void apiFetch(`submissions/${s.id}`, {
        method: 'PATCH',
        body: { status: 'graded', score: check.total, draftScore: null, draftRubricScores: null, draftFeedback: null },
      }).catch(() => {})
      void syncSubmissionRubricScores(apiFetch, s.id, cleanRows)
      void syncSubmissionFeedback(apiFetch, { submissionId: s.id, facultyId: this.facultyId, comment: feedback })

      const auth = useAuthStore()
      const corrId = createCorrelationId()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Published grade (${check.total}/${maxPts}) for ${s.name}${assign ? ` on ${assign.title}` : ''}`,
        status: 'Success',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Assignments',
        action: 'UPDATE',
        description: `Published grade (${check.total}/${maxPts}) for ${s.name}${assign ? ` on ${assign.title}` : ''}`,
        reference_id: corrId,
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACADEMIC_RECORD',
        action: 'GRADE_PUBLISHED',
        target_type: 'SUBMISSION',
        target_id: String(s.id),
        old_values: { status: prevStatus, score: prevScore },
        new_values: { status: 'graded', score: check.total, student: s.name, assignment: assign?.title || '' },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
      this.flash(`${s.name}'s grade published`)
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})
