import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import { formatDocumentTypeLabel } from '~/utils/student-submission'
import {
  fetchTables,
  formatCourseBanner,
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

const fmt = (ms) => {
  const d = new Date(ms)
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}

export const useInstructorSubmissionsStore = defineStore('instructor-submissions', {
  state: () => ({
    loaded: false,
    facultyId: null,
    course: { id: null, code: '', title: '', term: '', section: '', students: 0 },
    assignments: [],
    students: [],
    footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
    entries: [],
    assignmentId: null,
    tab: 'needs-review', // 'needs-review' | 'graded' | 'missing' | 'all'
    search: '',
    sortOpen: false,
    selectedId: null,
    inputs: {}, // { [entryId]: { score, feedback } }
    modal: null, // { type: 'review' | 'course' }
    toast: ''
  }),

  getters: {
    assignment() {
      return this.assignments.find((a) => String(a.id) === String(this.assignmentId)) ?? this.assignments[0] ?? null
    },

    all() {
      const a = this.assignment
      if (!a) return []
      return this.entries
        .filter((e) => String(e.assignmentId) === String(a.id))
        .map((e) => {
          const name = this.students.find((s) => String(s.id) === String(e.studentId))?.name || 'Student'
          const file = e.fileName || (e.status !== 'missing' ? `${name.replace(/\s+/g, '')}_${a.fileSuffix}.pdf` : '')
          return {
            ...e,
            name,
            atLabel: e.at ? fmt(e.at) : '—',
            scoreLabel: e.status === 'graded'
              ? `${e.score} / ${a.points}`
              : e.draftScore != null
                ? `${e.draftScore} draft`
                : '—',
            file,
            fileType: e.status === 'missing' ? '—' : formatDocumentTypeLabel(file),
          }
        })
    },

    counts() {
      const c = { 'needs-review': 0, graded: 0, missing: 0, all: this.all.length }
      this.all.forEach((e) => c[e.status]++)
      return c
    },

    rows() {
      const q = this.search.trim().toLowerCase()
      return this.all
        .filter((e) => (this.tab === 'all' || e.status === this.tab) && (!q || e.name.toLowerCase().includes(q)))
        .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.name.localeCompare(b.name))
    },

    selected() { return this.all.find((e) => String(e.id) === String(this.selectedId)) ?? null },
    selectedInput() {
      const e = this.selected
      if (!e) return { rubricRows: [], feedback: '' }
      return this.inputs[e.id] ?? {
        rubricRows: e.rubricRows || [],
        feedback: e.feedback ?? '',
      }
    },

    stats() {
      const a = this.assignment
      const c = this.counts
      const drafts = this.all.filter((e) => e.status === 'needs-review' && e.draftScore != null).length
      return [
        { id: 'review', label: 'Needs review', value: c['needs-review'], hint: drafts ? `${drafts} draft saved` : 'Ready for grading' },
        { id: 'graded', label: 'Graded', value: c.graded, hint: c.graded ? 'Published to students' : 'None published yet' },
        { id: 'missing', label: 'Yet to submit', value: c.missing, hint: a ? `Out of ${c.all} students` : '—' },
        { id: 'all', label: 'Total expected', value: c.all, hint: a?.title ?? '—' }
      ]
    },

    footLine() {
      const n = this.rows.length
      if (this.search.trim()) return `${n} match${n === 1 ? '' : 'es'} for “${this.search.trim()}”`
      if (this.tab === 'needs-review' && this.assignment) {
        const dueMs = new Date(this.assignment.dueAt).getTime()
        const late = this.rows.filter((r) => r.at && r.at > dueMs).length
        return `Showing all ${n} submissions awaiting review · ${late ? `${late} late` : 'No late submissions'}`
      }
      if (this.tab === 'graded') return `Showing ${n} graded submissions`
      if (this.tab === 'missing') return `Showing ${n} students who haven't submitted`
      return `Showing all ${n} students`
    },

    csv() {
      if (!this.assignment) return ''
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`
      const head = ['Student', 'Assignment', 'Status', 'Submitted', 'Score']
      const body = this.all.map((e) => [e.name, this.assignment.title, e.status, e.atLabel, e.scoreLabel])
      return [head, ...body].map((r) => r.map(q).join(',')).join('\n')
    }
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const auth = useAuthStore()
      const { courses, assignments, submissions, students, enrollments, feedback, faculty, rubricScores } = await fetchTables([
        'courses',
        'assignments',
        'submissions',
        'students',
        'enrollments',
        'feedback',
        'faculty',
        'rubricScores',
      ])

      const primaryCourse = pickInstructorCourse(courses, auth.user, faculty)
      this.facultyId = primaryCourse?.facultyId ?? null
      const courseId = primaryCourse?.id
      const enrolledIds = new Set(
        enrollments
          .filter((e) => String(e.courseId) === String(courseId))
          .map((e) => String(e.studentId))
      )
      const courseStudents = students.filter((s) => enrolledIds.has(String(s.id)))
      const courseAssignments = assignments
        .filter((a) => String(a.courseId) === String(courseId))
        .sort((a, b) => String(b.dueDate).localeCompare(String(a.dueDate)))

      this.course = formatCourseBanner(primaryCourse, courseStudents.length)
      this.assignments = courseAssignments.map((a) => {
        const rubric = normalizeAssignmentRubric(a)
        return {
          id: a.id,
          title: a.title,
          kind: 'Assignment',
          fileSuffix: a.title.replace(/[^a-z0-9]+/gi, ''),
          dueAt: a.dueDate,
          points: sumRubricMax(rubric) || (a.maxPoints ?? 100),
          rubric,
        }
      })
      this.students = courseStudents.map((s) => ({ id: s.id, name: s.name }))

      const entries = []
      for (const a of this.assignments) {
        for (const st of this.students) {
          const sub = submissions.find(
            (s) => String(s.assignmentId) === String(a.id) && String(s.studentId) === String(st.id)
          )
          const fb = sub ? pickFeedback(feedback, sub.id, 'submissions') : null
          const status = sub ? toInstructorSubmissionStatus(sub.status) : 'missing'
          const savedRows = sub
            ? (Array.isArray(sub.draftRubricScores) && sub.draftRubricScores.length
                ? sub.draftRubricScores
                : rubricScores.filter((r) => String(r.submissionId) === String(sub.id)))
            : []
          entries.push({
            id: sub?.id ?? `missing-${a.id}-${st.id}`,
            submissionId: sub?.id ?? null,
            assignmentId: a.id,
            studentId: st.id,
            status,
            at: sub?.submittedAt ? new Date(sub.submittedAt).getTime() : null,
            score: sub?.score ?? null,
            draftScore: sub?.draftScore ?? null,
            fileName: sub?.fileName || '',
            filePath: sub?.filePath || '',
            size: sub?.fileSize || '',
            pages: sub?.pages ?? null,
            note: sub?.note || '',
            feedback: sub?.draftFeedback ?? fb?.comment ?? '',
            rubricRows: buildSubmissionRubricRows(
              a.rubric,
              savedRows,
              status === 'graded' ? sub?.score : sub?.draftScore
            ),
          })
        }
      }

      this.entries = entries
      this.inputs = {}
      this.assignmentId = this.assignments[0]?.id ?? null
      this.tab = this.counts['needs-review'] ? 'needs-review' : 'all'
      this.selectedId = this.rows[0]?.id ?? this.entries[0]?.id ?? null
      this.loaded = true
    },

    setTab(t) {
      this.tab = t
      if (!this.rows.some((r) => String(r.id) === String(this.selectedId))) {
        this.selectedId = this.rows[0]?.id ?? this.selectedId
      }
    },
    setAssignment(id) {
      this.assignmentId = id
      this.sortOpen = false
      this.tab = this.counts['needs-review'] ? 'needs-review' : 'graded'
      this.selectedId = this.rows[0]?.id ?? null
    },
    select(id) { this.selectedId = id },
    setInput(patch) {
      if (!this.selected) return
      this.inputs[this.selected.id] = { ...this.selectedInput, ...patch }
    },
    openModal(type) { this.modal = { type }; this.sortOpen = false },
    closeModal() { this.modal = null },

    saveDraft(id, rubricRows, feedback) {
      const check = evaluateRubricEntry(rubricRows)
      if (!check.valid) return this.flash(check.error)
      const e = this.entries.find((x) => String(x.id) === String(id))
      if (!e) return
      const assign = this.assignments.find((a) => String(a.id) === String(e.assignmentId))
      const cleanRows = rubricRows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      e.draftScore = check.total
      e.feedback = feedback
      e.rubricRows = buildSubmissionRubricRows(assign?.rubric || [], cleanRows)
      if (e.submissionId) {
        void apiFetch(`submissions/${e.submissionId}`, {
          method: 'PATCH',
          body: { draftScore: check.total, draftRubricScores: cleanRows, draftFeedback: feedback },
        }).catch(() => {})
      }
      const draftName = this.students.find((s) => String(s.id) === String(e.studentId))?.name || 'Student'
      const auth = useAuthStore()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Saved draft score (${check.total}) for ${draftName} on ${this.assignment?.title || 'assignment'}`,
        status: 'Pending',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Submissions',
        action: 'UPDATE',
        description: `Saved draft score (${check.total}) for ${draftName} on ${this.assignment?.title || 'assignment'}`,
        reference_id: String(e.submissionId || e.id),
      })
      delete this.inputs[id]
      this.flash('Draft saved')
    },
    publishGrade(id, rubricRows, feedback) {
      const check = evaluateRubricEntry(rubricRows)
      if (!check.valid) return this.flash(check.error)
      const queue = this.all.filter((r) => r.status === 'needs-review').sort((a, b) => a.at - b.at)
      const i = queue.findIndex((r) => String(r.id) === String(id))
      const e = this.entries.find((x) => String(x.id) === String(id))
      if (!e) return
      const prevStatus = e.status
      const prevScore = e.score ?? null
      const assign = this.assignments.find((a) => String(a.id) === String(e.assignmentId))
      const cleanRows = rubricRows.map((r) => ({
        criterionId: r.criterionId,
        courseOutcome: r.courseOutcome,
        criterion: r.criterion,
        maxScore: r.maxScore,
        score: Number(r.score),
      }))
      const name = this.students.find((s) => String(s.id) === String(e.studentId))?.name || 'Student'
      Object.assign(e, {
        status: 'graded',
        score: check.total,
        draftScore: null,
        feedback,
        rubricRows: buildSubmissionRubricRows(assign?.rubric || [], cleanRows),
      })
      if (e.submissionId) {
        void apiFetch(`submissions/${e.submissionId}`, {
          method: 'PATCH',
          body: { status: 'graded', score: check.total, draftScore: null, draftRubricScores: null, draftFeedback: null },
        }).catch(() => {})
        void syncSubmissionRubricScores(apiFetch, e.submissionId, cleanRows)
        void syncSubmissionFeedback(apiFetch, { submissionId: e.submissionId, facultyId: this.facultyId, comment: feedback })
      }
      const auth = useAuthStore()
      const corrId = createCorrelationId()
      void recordTransaction({
        type: 'Grade',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Published grade (${check.total}) for ${name} on ${this.assignment?.title || 'assignment'}`,
        status: 'Success',
        course: this.course ? `${this.course.code} · ${this.course.title}` : null,
        timeline: [
          { title: 'Rubric evaluated', detail: `Scored ${check.total} / ${assign?.points ?? 100} for ${name}`, actor: auth.user?.name || 'Instructor', status: 'Success' },
          { title: 'Grade released', detail: `Published in ${this.course?.code || 'course'}`, actor: 'Turnly Gradebook', status: 'Success' },
        ],
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Submissions',
        action: 'UPDATE',
        description: `Published grade (${check.total}) for ${name} on ${this.assignment?.title || 'assignment'}`,
        reference_id: corrId,
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACADEMIC_RECORD',
        action: 'GRADE_PUBLISHED',
        target_type: 'SUBMISSION',
        target_id: String(e.submissionId || e.id),
        old_values: { status: prevStatus, score: prevScore },
        new_values: {
          status: 'graded',
          score: check.total,
          student: name,
          assignment: this.assignment?.title || '',
          course: this.course?.code || '',
        },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
      delete this.inputs[id]
      this.selectedId = i < 0 ? id : (queue[i + 1] ?? queue[i - 1])?.id ?? id
      this.closeModal()
      this.flash(`${name}'s grade published`)
    },
    remind(id) {
      const e = this.entries.find((x) => String(x.id) === String(id))
      if (!e) return
      e.reminded = true
      const name = this.students.find((s) => String(s.id) === String(e.studentId))?.name || 'Student'
      this.flash(`Reminder sent to ${name}`)
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})
