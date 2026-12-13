import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { toCsv } from '~/utils/download'
import { recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import {
  fetchTables,
  formatCourseBanner,
  pickInstructorCourse,
  toInstructorSubmissionStatus,
} from '~/utils/db'
import {
  buildSubmissionRubricRows,
  distributeScoreToRubric,
  evaluateRubricEntry,
  normalizeAssignmentRubric,
  sumRubricMax,
  syncSubmissionRubricScores,
} from '~/utils/rubrics'

export const STATUS_FILTERS = [
  { key: 'all', label: 'All students' },
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Draft' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'not-submitted', label: 'Not submitted' }
]

export const useInstructorGradebookStore = defineStore('instructor-gradebook', {
  state: () => ({
    loaded: false,
    course: { id: null, code: '', title: '', term: '', section: '', students: 0 },
    assignments: [],
    records: [],
    footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
    search: '',
    statusFilter: 'all',
    assignmentFilter: 'all',
    statusMenuOpen: false,
    assignmentMenuOpen: false,
    selectedId: null,
    modal: null,
    saving: false,
    toast: ''
  }),

  getters: {
    orderedAssignments(state) {
      return [...state.assignments].sort((a, b) =>
        String(a.dueAt || '').localeCompare(String(b.dueAt || ''))
      )
    },

    displayedAssignments(state) {
      if (state.assignmentFilter === 'all') return this.orderedAssignments
      return this.orderedAssignments.filter((a) => String(a.id) === String(state.assignmentFilter))
    },

    totalPoints() {
      return this.displayedAssignments.reduce((sum, a) => sum + (Number(a.points) || 0), 0)
    },

    rows(state) {
      const cols = this.displayedAssignments
      return state.records.map((rec) => {
        const entries = cols.map((a) => {
          const entry = rec.scores?.[a.id] ?? { status: 'missing', score: null, draftScore: null }
          return { assignment: a, ...entry }
        })

        const hasDraft = entries.some((e) => e.status !== 'graded' && e.draftScore != null)
        const hasMissing = entries.some((e) => e.status === 'missing')
        const hasReview = entries.some((e) => e.status === 'needs-review')
        const allGraded = entries.length > 0 && entries.every((e) => e.status === 'graded')

        let overallStatus = 'published'
        let statusLabel = 'Published'
        let statusPill = 'tl-pill-green'

        if (hasDraft) {
          overallStatus = 'draft'
          statusLabel = 'Draft'
          statusPill = 'tl-pill-amber'
        } else if (hasReview) {
          overallStatus = 'in-progress'
          statusLabel = 'In progress'
          statusPill = 'tl-pill-amber'
        } else if (hasMissing) {
          overallStatus = 'not-submitted'
          statusLabel = 'Not submitted'
          statusPill = 'tl-pill-amber'
        }

        const earned = entries.reduce(
          (sum, e) => sum + (e.status === 'graded' && e.score != null ? Number(e.score) : 0),
          0
        )
        const possible = entries.reduce(
          (sum, e) => sum + (e.status === 'graded' ? Number(e.assignment.points) || 0 : 0),
          0
        )
        const coursePct = allGraded && possible > 0 ? `${Math.round((earned / possible) * 100)}%` : '—'

        return {
          ...rec,
          overallStatus,
          statusLabel,
          statusPill,
          allGraded,
          hasDraft,
          earned,
          possible,
          coursePct
        }
      })
    },

    filteredRows(state) {
      const q = state.search.trim().toLowerCase()
      return this.rows.filter((r) => {
        const matchesStatus = state.statusFilter === 'all' || r.overallStatus === state.statusFilter
        const matchesQuery = !q || r.name.toLowerCase().includes(q)
        return matchesStatus && matchesQuery
      })
    },

    draftEntries(state) {
      const drafts = []
      for (const rec of state.records) {
        for (const a of this.orderedAssignments) {
          const entry = rec.scores?.[a.id]
          if (entry && entry.status !== 'graded' && entry.draftScore != null) {
            drafts.push({ record: rec, assignment: a, entry })
          }
        }
      }
      return drafts
    },

    stats(state) {
      const assigns = this.orderedAssignments
      const totalSlots = state.records.length * assigns.length
      let publishedCount = 0
      let draftCount = 0
      let reviewCount = 0
      let missingCount = 0

      for (const rec of state.records) {
        for (const a of assigns) {
          const e = rec.scores?.[a.id] ?? { status: 'missing', draftScore: null }
          if (e.status === 'graded') publishedCount += 1
          else if (e.draftScore != null) draftCount += 1
          else if (e.status === 'needs-review') reviewCount += 1
          else if (e.status === 'missing') missingCount += 1
        }
      }

      return [
        {
          id: 'published',
          label: 'Published grades',
          value: `${publishedCount} / ${totalSlots}`,
          hint: `Across ${assigns.length} assignment${assigns.length === 1 ? '' : 's'}`,
          icon: 'CheckCircle2',
          tone: 'success'
        },
        {
          id: 'drafts',
          label: 'Draft scores',
          value: draftCount,
          hint: draftCount ? 'Ready to publish' : 'No pending drafts',
          icon: 'Copy',
          tone: 'neutral'
        },
        {
          id: 'review',
          label: 'Awaiting review',
          value: reviewCount,
          hint: 'Submitted, no grade yet',
          icon: 'ClipboardCheck',
          tone: 'neutral'
        },
        {
          id: 'missing',
          label: 'Not submitted',
          value: missingCount,
          hint: 'Missing assignment uploads',
          icon: 'Users',
          tone: 'neutral'
        }
      ]
    },

    csv() {
      const cols = this.orderedAssignments
      const headers = ['Student', 'Section', ...cols.map((a) => `${a.title} (/${a.points})`), 'Status', 'Course Grade']
      const dataRows = this.rows.map((r) => [
        r.name,
        r.section,
        ...cols.map((a) => {
          const e = r.scores?.[a.id]
          if (!e) return 'Not submitted'
          if (e.status === 'graded' && e.score != null) return e.score
          if (e.draftScore != null) return `${e.draftScore} (draft)`
          return e.status === 'needs-review' ? 'Needs review' : 'Not submitted'
        }),
        r.statusLabel,
        r.coursePct
      ])
      return toCsv([headers, ...dataRows])
    }
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const auth = useAuthStore()
      const { courses, assignments, submissions, students, enrollments, faculty, rubricScores } = await fetchTables([
        'courses',
        'assignments',
        'submissions',
        'students',
        'enrollments',
        'faculty',
        'rubricScores',
      ])

      const primaryCourse = pickInstructorCourse(courses, auth.user, faculty)
      const courseId = primaryCourse?.id
      const enrolledIds = new Set(
        enrollments
          .filter((e) => String(e.courseId) === String(courseId))
          .map((e) => String(e.studentId))
      )
      const courseStudents = students.filter((s) => enrolledIds.has(String(s.id)))
      const courseAssigns = assignments.filter((a) => String(a.courseId) === String(courseId))

      this.course = formatCourseBanner(primaryCourse, courseStudents.length)
      this.assignments = courseAssigns.map((a) => {
        const rubric = normalizeAssignmentRubric(a)
        return {
          id: a.id,
          title: a.title,
          points: sumRubricMax(rubric) || (a.maxPoints ?? 100),
          dueAt: a.dueDate,
          rubric,
        }
      })

      this.records = courseStudents.map((st) => {
        const scores = {}
        for (const a of this.assignments) {
          const sub = submissions.find(
            (s) => String(s.assignmentId) === String(a.id) && String(s.studentId) === String(st.id)
          )
          const status = sub ? toInstructorSubmissionStatus(sub.status) : 'missing'
          const savedRows = sub
            ? (Array.isArray(sub.draftRubricScores) && sub.draftRubricScores.length
                ? sub.draftRubricScores
                : rubricScores.filter((r) => String(r.submissionId) === String(sub.id)))
            : []
          scores[a.id] = {
            submissionId: sub?.id ?? null,
            status,
            score: sub?.score ?? null,
            draftScore: sub?.draftScore ?? null,
            rubricRows: buildSubmissionRubricRows(
              a.rubric,
              savedRows,
              status === 'graded' ? sub?.score : sub?.draftScore
            ),
          }
        }
        return {
          id: `gb-${st.id}`,
          studentId: st.id,
          name: st.name,
          section: this.course.section,
          scores,
        }
      })

      this.selectedId = this.records[0]?.id ?? null
      this.loaded = true
    },

    selectRow(id) {
      this.selectedId = id
    },

    setStatusFilter(key) {
      this.statusFilter = key
      this.statusMenuOpen = false
    },

    setAssignmentFilter(key) {
      this.assignmentFilter = key
      this.assignmentMenuOpen = false
    },

    openModal(type, record = null) {
      this.statusMenuOpen = false
      this.assignmentMenuOpen = false
      if (record) this.selectedId = record.id
      this.modal = { type, record }
    },

    closeModal() {
      this.modal = null
    },

    async saveStudentGrades(recordId, scoreInputs, publish, rubricInputs = {}) {
      const rec = this.records.find((r) => String(r.id) === String(recordId))
      if (!rec) return false

      const nextScores = JSON.parse(JSON.stringify(rec.scores || {}))
      const patches = []

      for (const a of this.orderedAssignments) {
        const prev = nextScores[a.id] ?? { submissionId: null, status: 'missing', score: null, draftScore: null, rubricRows: [] }
        const customRows = rubricInputs?.[a.id]
        const evalRows = Array.isArray(customRows) && customRows.length ? evaluateRubricEntry(customRows) : null

        if (evalRows?.anyFilled) {
          if (!evalRows.valid) {
            this.flash(`${a.title}: ${evalRows.error}`)
            return false
          }
          const cleanRows = customRows.map((r) => ({
            criterionId: r.criterionId,
            courseOutcome: r.courseOutcome,
            criterion: r.criterion,
            maxScore: r.maxScore,
            score: Number(r.score),
          }))
          const num = evalRows.total
          nextScores[a.id] = publish
            ? { ...prev, status: 'graded', score: num, draftScore: null, rubricRows: buildSubmissionRubricRows(a.rubric || [], cleanRows) }
            : { ...prev, status: 'needs-review', score: null, draftScore: num, rubricRows: buildSubmissionRubricRows(a.rubric || [], cleanRows) }

          if (prev.submissionId != null) {
            patches.push(
              apiFetch(`submissions/${prev.submissionId}`, {
                method: 'PATCH',
                body: publish
                  ? { status: 'graded', score: num, draftScore: null, draftRubricScores: null }
                  : { draftScore: num, draftRubricScores: cleanRows },
              }).catch(() => {})
            )
            if (publish) {
              patches.push(syncSubmissionRubricScores(apiFetch, prev.submissionId, cleanRows))
            }
          }
          continue
        }

        const raw = scoreInputs[a.id]
        if (raw === '' || raw === null || raw === undefined) {
          if (prev.status !== 'missing') {
            nextScores[a.id] = { ...prev, status: 'needs-review', score: null, draftScore: null }
            if (prev.submissionId != null) {
              patches.push(
                apiFetch(`submissions/${prev.submissionId}`, {
                  method: 'PATCH',
                  body: { status: 'submitted', score: null, draftScore: null },
                }).catch(() => {})
              )
            }
          }
          continue
        }
        const num = Number(raw)
        if (!Number.isFinite(num) || num < 0 || num > a.points) {
          this.flash(`Scores for ${a.title} must be between 0 and ${a.points}`)
          return false
        }
        const distributedRows = distributeScoreToRubric(a.rubric || [], num)
        nextScores[a.id] = publish
          ? { ...prev, status: 'graded', score: num, draftScore: null, rubricRows: distributedRows }
          : { ...prev, status: 'needs-review', score: null, draftScore: num, rubricRows: distributedRows }

        if (prev.submissionId != null) {
          patches.push(
            apiFetch(`submissions/${prev.submissionId}`, {
              method: 'PATCH',
              body: publish
                ? { status: 'graded', score: num, draftScore: null, draftRubricScores: null }
                : { draftScore: num, draftRubricScores: distributedRows },
            }).catch(() => {})
          )
          if (publish && distributedRows.length) {
            patches.push(syncSubmissionRubricScores(apiFetch, prev.submissionId, distributedRows))
          }
        }
      }

      const prevSummary = Object.fromEntries(
        this.orderedAssignments.map((a) => [a.title, rec.scores?.[a.id]?.score ?? null])
      )
      const nextSummary = Object.fromEntries(
        this.orderedAssignments.map((a) => [a.title, nextScores[a.id]?.score ?? nextScores[a.id]?.draftScore ?? null])
      )

      this.saving = true
      try {
        await Promise.all(patches)
        rec.scores = nextScores
        const auth = useAuthStore()
        const corrId = createCorrelationId()
        void recordTransaction({
          type: 'Grade',
          actor: auth.user?.name || 'Instructor',
          actorRole: 'Instructor',
          actorEmail: auth.user?.email || '',
          userId: auth.user?.id ?? null,
          description: publish
            ? `Published gradebook grades for ${rec.name} in ${this.course?.code || 'course'}`
            : `Saved draft gradebook scores for ${rec.name}`,
          status: publish ? 'Success' : 'Pending',
          course: this.course ? `${this.course.code} · ${this.course.title}` : null,
        })
        void logActivity({
          user: auth.user,
          activity_type: 'USER_ACTION',
          module: 'GradeBook',
          action: 'UPDATE',
          description: publish
            ? `Published gradebook grades for ${rec.name} in ${this.course?.code || 'course'}`
            : `Saved draft gradebook scores for ${rec.name}`,
          reference_id: corrId,
        })
        if (publish) {
          void logAudit({
            actor: auth.user,
            event_category: 'ACADEMIC_RECORD',
            action: 'GRADE_PUBLISHED',
            target_type: 'GRADEBOOK',
            target_id: String(rec.studentId || rec.id),
            old_values: prevSummary,
            new_values: nextSummary,
            status: 'SUCCESS',
            correlation_id: corrId,
          })
        }
        this.closeModal()
        this.flash(publish ? `Published grades for ${rec.name}` : `Saved draft for ${rec.name}`)
        return true
      } finally {
        this.saving = false
      }
    },

    async publishAllDrafts() {
      const drafts = this.draftEntries
      if (!drafts.length) return

      this.saving = true
      try {
        const patches = []
        for (const { record, assignment, entry } of drafts) {
          const score = Number(entry.draftScore)
          record.scores[assignment.id] = {
            ...entry,
            status: 'graded',
            score,
            draftScore: null,
          }
          if (entry.submissionId != null) {
            const rowsToSync = Array.isArray(entry.rubricRows) && entry.rubricRows.length
              ? entry.rubricRows
              : distributeScoreToRubric(assignment.rubric || [], score)
            patches.push(
              apiFetch(`submissions/${entry.submissionId}`, {
                method: 'PATCH',
                body: { status: 'graded', score, draftScore: null, draftRubricScores: null },
              }).catch(() => {})
            )
            if (rowsToSync.length) {
              patches.push(syncSubmissionRubricScores(apiFetch, entry.submissionId, rowsToSync))
            }
          }
        }
        await Promise.all(patches)
        const auth = useAuthStore()
        const corrId = createCorrelationId()
        void recordTransaction({
          type: 'Grade',
          actor: auth.user?.name || 'Instructor',
          actorRole: 'Instructor',
          actorEmail: auth.user?.email || '',
          userId: auth.user?.id ?? null,
          description: `Published ${drafts.length} draft grade${drafts.length === 1 ? '' : 's'} in ${this.course?.code || 'course'}`,
          status: 'Success',
          course: this.course ? `${this.course.code} · ${this.course.title}` : null,
        })
        void logActivity({
          user: auth.user,
          activity_type: 'USER_ACTION',
          module: 'GradeBook',
          action: 'UPDATE',
          description: `Published ${drafts.length} draft grade${drafts.length === 1 ? '' : 's'} in ${this.course?.code || 'course'}`,
          reference_id: corrId,
        })
        void logAudit({
          actor: auth.user,
          event_category: 'ACADEMIC_RECORD',
          action: 'GRADE_PUBLISHED',
          target_type: 'GRADEBOOK',
          target_id: String(this.course?.id || 'course'),
          old_values: { pendingDrafts: drafts.length },
          new_values: { publishedCount: drafts.length, course: this.course?.code || '' },
          status: 'SUCCESS',
          correlation_id: corrId,
        })
        this.flash(`Published ${drafts.length} draft grade${drafts.length === 1 ? '' : 's'}`)
      } finally {
        this.saving = false
      }
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2400)
    }
  }
})
