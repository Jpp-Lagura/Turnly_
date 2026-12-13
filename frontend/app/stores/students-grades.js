import { defineStore } from 'pinia'
import { downloadBlob, toCsv } from '~/utils/download'
import { logActivity } from '~/utils/activity-logs'
import { useAuthStore } from '~/stores/auth'
import {
  DEFAULT_SEMESTER,
  SEMESTERS,
  sortSemesters,
} from '~/constants/semesters'
import {
  facultyDisplayName,
  fetchTables,
  pickFeedback,
  resolveStudentRecord,
} from '~/utils/db'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`)
const shortDate = (iso) => `${MONTHS[day(iso).getMonth()]} ${day(iso).getDate()}`
const pct = (a) => (a.points ? Math.round((a.score / a.points) * 100) : 0)
const mean = (list) => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : null)
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

const DEFAULT_GRADE_SCALE = [
  { letter: 'A', min: 90 },
  { letter: 'B+', min: 87 },
  { letter: 'B', min: 83 },
  { letter: 'B-', min: 80 },
  { letter: 'C+', min: 77 },
  { letter: 'C', min: 73 },
  { letter: 'C-', min: 70 },
  { letter: 'D', min: 60 },
  { letter: 'F', min: 0 },
]

const letterFor = (value, scale) => {
  if (value === null) return null
  return scale.find((g) => value >= g.min)?.letter ?? 'F'
}

export const useGradesStore = defineStore('grades', {
  state: () => ({
    loaded: false,
    semester: DEFAULT_SEMESTER,
    semesters: [...SEMESTERS],
    updated: null,
    scale: DEFAULT_GRADE_SCALE,
    students: [],
    enrollments: [],
    courses: [],
    assignments: [],
    submissions: [],
    feedbackRecords: [],
    faculty: [],
  }),

  getters: {
    student(state) {
      const userId = useAuthStore().user?.id
      return resolveStudentRecord(state.students, userId)
    },

    updatedLabel(state) {
      if (!state.updated) return ''
      const parsed = day(state.updated)
      if (Number.isNaN(parsed.getTime())) return ''
      return parsed.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    },

    semCourses(state) {
      const st = this.student
      if (!st) return []
      const enrolledIds = new Set(
        state.enrollments
          .filter((e) => String(e.studentId) === String(st.id))
          .map((e) => String(e.courseId))
      )
      return state.courses.filter(
        (course) =>
          course.semester === state.semester && enrolledIds.has(String(course.id))
      )
    },

    catalog(state) {
      const courseById = new Map(state.courses.map((c) => [String(c.id), c]))
      return state.assignments.map((a) => {
        const c = courseById.get(String(a.courseId))
        return {
          id: a.id,
          title: a.title,
          courseId: a.courseId,
          courseCode: c?.code || '',
          semester: c?.semester || state.semester,
          points: a.maxPoints ?? 100,
        }
      })
    },

    /* Only the signed-in student's grade records, joined with assignment details. */
    records(state) {
      const st = this.student
      if (!st) return []
      const byId = new Map(this.catalog.map((a) => [String(a.id), a]))
      return state.submissions
        .filter((s) => String(s.studentId) === String(st.id))
        .map((s) => {
          const a = byId.get(String(s.assignmentId))
          if (!a) return null
          const fb = pickFeedback(state.feedbackRecords, s.id, 'gradebook')
          const rawDate = fb?.createdAt || s.gradedAt || s.submittedAt || ''
          return {
            id: s.id,
            assignmentId: a.id,
            title: a.title,
            courseCode: a.courseCode,
            semester: a.semester,
            points: a.points,
            status: s.status,
            score: s.score,
            gradedAt: rawDate ? String(rawDate).slice(0, 10) : null,
            comment: fb?.comment ?? s.feedback ?? null,
            facultyId: fb?.facultyId ?? s.gradedByFacultyId ?? null,
            feedbackAt: fb?.createdAt || s.gradedAt || null,
            feedbackId: fb?.id ?? `submission-${s.id}`,
          }
        })
        .filter(Boolean)
    },

    semAssignments(state) {
      return this.records.filter((a) => a.semester === state.semester)
    },

    graded() {
      return this.semAssignments
        .filter((a) => a.status === 'graded' && a.score != null)
        .sort((a, b) => String(a.gradedAt || '').localeCompare(String(b.gradedAt || '')))
    },

    pendingCount() {
      return this.semAssignments.filter((a) => ['submitted', 'late'].includes(a.status)).length
    },

    revisionCount() {
      return this.semAssignments.filter((a) => a.status === 'needs-revision').length
    },

    overall() {
      const m = mean(this.graded.map(pct))
      return m === null ? null : Math.round(m)
    },

    pointsEarned() {
      return this.graded.reduce((s, a) => s + a.score, 0)
    },

    pointsPossible() {
      return this.graded.reduce((s, a) => s + a.points, 0)
    },

    cards() {
      const has = this.graded.length > 0
      const top = has ? [...this.graded].sort((a, b) => pct(b) - pct(a))[0] : null
      const rev = this.revisionCount
      const revNote =
        rev === 0 ? 'Nothing needs revision' : rev === 1 ? '1 other needs revision' : `${rev} others need revision`

      return [
        {
          label: 'Overall Average',
          value: has ? `${this.overall}%` : '—',
          note: has ? `${this.graded.length} equally weighted graded` : 'No graded work yet',
        },
        {
          label: 'Highest Grade',
          value: top ? `${pct(top)}%` : '—',
          note: top ? `${top.title} · ${top.courseCode}` : 'No graded work yet',
        },
        {
          label: 'Graded Assignments',
          value: this.graded.length,
          note: `${this.pointsPossible} points possible`,
        },
        {
          label: 'Pending Grades',
          value: this.pendingCount,
          note: revNote,
        },
      ]
    },

    courseRows(state) {
      return this.semCourses.map((c) => {
        const list = this.graded.filter((a) => a.courseCode === c.code)
        const m = mean(list.map(pct))
        const avg = m === null ? null : Math.round(m)
        const total = this.catalog.filter(
          (a) => a.courseCode === c.code && a.semester === state.semester
        ).length
        return {
          code: c.code,
          name: c.name,
          total,
          gradedCount: list.length,
          avg,
          letter: letterFor(avg, state.scale),
        }
      })
    },

    courseCountLabel() {
      return plural(this.courseRows.length, 'course')
    },

    footnote() {
      const used = new Set(this.courseRows.map((r) => r.letter).filter(Boolean))
      const scale = this.scale
        .filter((g) => used.has(g.letter))
        .map((g) => `${g.letter} ≥ ${g.min}`)
        .join(' · ')
      const base = `Overall average: ${this.pointsEarned}/${this.pointsPossible} points. Only published grades count; pending and revision work is excluded.`
      return scale ? `${base} ${scale}.` : base
    },

    trend() {
      return this.graded.map((a) => ({
        id: a.id,
        label: shortDate(a.gradedAt),
        title: a.title,
        courseCode: a.courseCode,
        score: a.score,
        points: a.points,
        pct: pct(a),
      }))
    },

    trendSubtitle() {
      const last = this.graded[this.graded.length - 1]
      if (!last) return 'No graded assignments yet'
      const month = day(last.gradedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      return `Your ${this.graded.length} graded assignments · ${month}`
    },

    recentFeedback(state) {
      const facultyById = new Map(state.faculty.map((f) => [String(f.id), f]))

      return this.graded
        .filter((r) => r.comment)
        .sort((a, b) => String(b.feedbackAt || '').localeCompare(String(a.feedbackAt || '')))
        .slice(0, 2)
        .map((r) => ({
          id: r.feedbackId,
          instructor: facultyDisplayName(facultyById.get(String(r.facultyId))) || 'Instructor',
          courseCode: r.courseCode,
          assignment: r.title,
          score: r.score,
          points: r.points,
          comment: r.comment,
          givenAt: String(r.feedbackAt || '').slice(0, 10),
        }))
    },
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const userId = useAuthStore().user?.id
      const tables = await fetchTables([
        'students',
        'enrollments',
        'courses',
        'assignments',
        'submissions',
        'feedback',
        'faculty',
        'settings',
      ])

      this.students = tables.students
      this.enrollments = tables.enrollments
      this.courses = tables.courses
      this.assignments = tables.assignments
      this.submissions = tables.submissions
      this.feedbackRecords = tables.feedback
      this.faculty = tables.faculty

      // Build the term list from the courses this student is actually enrolled
      // in. Trusting the saved workspace semester alone can select a term with
      // no courses and leave the whole page empty.
      const st = resolveStudentRecord(tables.students, userId)
      const enrolledCourseIds = new Set(
        st
          ? tables.enrollments
              .filter((e) => String(e.studentId) === String(st.id))
              .map((e) => String(e.courseId))
          : []
      )
      const courseTerms = sortSemesters(
        tables.courses
          .filter((c) => c.semester && enrolledCourseIds.has(String(c.id)))
          .map((c) => c.semester)
      )

      const settingsRecord =
        tables.settings.find(
          (row) => userId != null && String(row.userId) === String(userId)
        ) ?? null
      const preferredSemester = settingsRecord?.workspace?.semester || ''
      const termOptions = courseTerms.length ? courseTerms : SEMESTERS
      const preferredIsAvailable =
        Boolean(preferredSemester) && termOptions.includes(preferredSemester)

      this.semesters = sortSemesters(
        preferredIsAvailable ? [...termOptions, preferredSemester] : termOptions
      )
      this.semester = preferredIsAvailable
        ? preferredSemester
        : courseTerms.length
          ? this.semesters[0]
          : DEFAULT_SEMESTER

      const latestDate = [
        ...tables.feedback.map((f) => f.createdAt),
        ...tables.submissions.flatMap((s) => [s.gradedAt, s.submittedAt]),
      ]
        .map((value) => String(value || '').slice(0, 10))
        .filter(Boolean)
        .sort()
        .pop()
      this.updated = latestDate || null

      this.loaded = true
    },

    downloadReport() {
      const rows = [['Student', 'Course', 'Code', 'Graded', 'Total', 'Average %', 'Letter']]
      this.courseRows.forEach((r) =>
        rows.push([this.student?.name ?? '', r.name, r.code, r.gradedCount, r.total, r.avg ?? '', r.letter ?? ''])
      )
      const filename = `grade-report-${this.semester.replace(/\s+/g, '-').toLowerCase()}.csv`
      downloadBlob(
        toCsv(rows),
        filename,
        'text/csv;charset=utf-8'
      )
      void logActivity({
        activity_type: 'FILE_DOWNLOAD',
        module: 'Grades',
        action: 'DOWNLOAD',
        description: `Downloaded ${this.semester} grade report CSV`,
        reference_id: filename,
      })
    },
  },
})
