import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import {
  fetchTables,
  filterInstructorCourses,
  formatDueLabel,
  pickInstructorCourse,
  resolveInstructorFacultyIds,
  toInstructorSubmissionStatus,
} from '~/utils/db'

let uid = 100

export const useInstructorCoursesStore = defineStore('instructor-courses', {
  state: () => ({
    loaded: false,
    ownerFacultyId: 7,
    workspace: 'Fall semester 2026',
    courses: [],
    assignments: [],
    students: [],
    studentDirectory: [],
    footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
    tab: 'active', // 'active' | 'archived'
    search: '',
    selectedCourseId: null,
    modal: null, // { type: 'create' | 'manage-course' | 'view-student' | 'roster' | 'assignment', id? }
    assignError: '',
    assigning: false,
    toast: ''
  }),

  getters: {
    activeCourses: (s) => s.courses.filter((c) => !c.archived),
    archivedCourses: (s) => s.courses.filter((c) => c.archived),
    visibleCourses() { return this.tab === 'active' ? this.activeCourses : this.archivedCourses },
    selectedCourse() { return this.courses.find((c) => String(c.id) === String(this.selectedCourseId)) ?? null },
    courseStudents() { return this.students.filter((x) => String(x.courseId) === String(this.selectedCourseId)) },
    unenrolledStudents() {
      if (!this.selectedCourseId) return []
      const enrolledIds = new Set(this.courseStudents.map((s) => String(s.studentId)))
      const enrolledUserIds = new Set(this.courseStudents.map((s) => String(s.userId ?? '')).filter(Boolean))
      return this.studentDirectory.filter((st) =>
        !enrolledIds.has(String(st.id)) &&
        !(st.userId != null && enrolledUserIds.has(String(st.userId)))
      )
    },
    rosterRows() {
      const q = this.search.trim().toLowerCase()
      return this.courseStudents.filter((x) => !q || x.name.toLowerCase().includes(q))
    },
    awaiting() { return this.courseStudents.filter((x) => x.reviewStatus === 'needs-review').length },
    dueSoon() { return this.assignments.find((a) => String(a.courseId) === String(this.selectedCourseId) && a.dueSoon) ?? null },

    modalStudent() { return this.modal?.type === 'view-student' ? this.students.find((x) => String(x.id) === String(this.modal.id)) ?? null : null },
    modalCourse() { return this.modal?.type === 'manage-course' ? this.courses.find((c) => String(c.id) === String(this.modal.id)) ?? null : null },
    modalAssignment() { return this.modal?.type === 'assignment' ? this.assignments.find((a) => String(a.id) === String(this.modal.id)) ?? null : null },

    stats() {
      const act = this.activeCourses
      const first = act[0]
      const published = act.reduce((n, c) => n + c.publishedAssignments, 0)
      const review = this.students.filter((x) => x.reviewStatus === 'needs-review' && act.some((c) => String(c.id) === String(x.courseId))).length
      return [
        { id: 'active', label: 'Active courses', value: act.length, hint: act.length ? this.workspace : 'No active courses' },
        { id: 'enrolled', label: 'Enrolled students', value: act.reduce((n, c) => n + c.students, 0), hint: first ? `${first.code} · ${first.section}` : '—' },
        { id: 'published', label: 'Published assignments', value: published, hint: !published ? 'Nothing published yet' : `${published} visible to students` },
        { id: 'review', label: 'To review', value: review, hint: this.assignments.find((a) => a.dueSoon)?.title ?? 'Nothing waiting' }
      ]
    }
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const previousSelectedId = this.selectedCourseId
      const auth = useAuthStore()
      const [tables, usersResult] = await Promise.all([
        fetchTables([
          'courses',
          'assignments',
          'submissions',
          'students',
          'enrollments',
          'faculty',
        ]),
        Promise.resolve(apiFetch('users')).catch(() => []),
      ])
      const { courses, assignments, submissions, students, enrollments, faculty } = tables
      const users = Array.isArray(usersResult)
        ? usersResult
        : (Array.isArray(tables.users) ? tables.users : [])

      const userById = new Map(users.map((u) => [String(u.id), u]))
      const directory = []
      const seenUserIds = new Set()
      for (const st of students) {
        const matchedUser = st.userId != null ? userById.get(String(st.userId)) : null
        if (st.userId != null) seenUserIds.add(String(st.userId))
        directory.push({
          id: st.id,
          userId: st.userId ?? null,
          name: st.name || matchedUser?.name || 'Student',
          email: st.email || matchedUser?.email || '',
          studentId: st.studentId || matchedUser?.studentId || '',
          department: st.department || matchedUser?.department || '',
          persisted: true,
        })
      }
      for (const u of users) {
        if (String(u.role || '').toLowerCase() !== 'student') continue
        if (String(u.status || 'Active') !== 'Active') continue
        if (seenUserIds.has(String(u.id))) continue
        directory.push({
          id: u.studentProfileId ?? `stu-${u.id}`,
          userId: u.id,
          name: u.name,
          email: u.email || '',
          studentId: u.studentId || '',
          department: u.department || '',
          persisted: u.studentProfileId != null,
        })
      }
      this.studentDirectory = directory

      const studentById = new Map(students.map((s) => [String(s.id), s]))
      const matchedOwnedCourses = filterInstructorCourses(courses, auth.user, faculty)
      const isInstructorSession = String(auth.user?.role || '').toLowerCase() === 'instructor'
      const ownedCourses =
        matchedOwnedCourses.length > 0 || !isInstructorSession
          ? matchedOwnedCourses
          : courses
      const ownedCourseIds = new Set(ownedCourses.map((c) => String(c.id)))
      const facIds = [...resolveInstructorFacultyIds(auth.user, faculty)]
      if (facIds.length) {
        this.ownerFacultyId = Number.isFinite(Number(facIds[0])) ? Number(facIds[0]) : facIds[0]
      }
      const firstSem = ownedCourses[0]?.semester || courses[0]?.semester || 'Fall 2026'
      this.workspace = firstSem.replace(/^(\w+)\s(\d{4})$/, '$1 semester $2')

      this.courses = ownedCourses.map((c) => {
        const enrolledCount = enrollments.filter((e) => String(e.courseId) === String(c.id)).length
        const assignCount = assignments.filter((a) => String(a.courseId) === String(c.id)).length
        const sec = c.section
          ? (String(c.section).toLowerCase().startsWith('section') ? c.section : `Section ${c.section}`)
          : 'Section A'
        return {
          id: c.id,
          code: c.code,
          title: c.name,
          term: c.semester || 'Fall 2026',
          section: sec,
          students: enrolledCount,
          publishedAssignments: assignCount,
          enrollmentCode: c.enrollmentCode || `${c.code.replace(/\s+/g, '').toUpperCase()}-F26-A`,
          archived: Boolean(c.archived),
        }
      })

      this.assignments = assignments
        .filter((a) => ownedCourseIds.has(String(a.courseId)))
        .map((a, idx) => {
          const total = enrollments.filter((e) => String(e.courseId) === String(a.courseId)).length
          const submitted = submissions.filter(
            (s) => String(s.assignmentId) === String(a.id) && toInstructorSubmissionStatus(s.status) !== 'missing'
          ).length
          return {
            id: a.id,
            courseId: a.courseId,
            title: a.title,
            due: formatDueLabel(a.dueDate),
            submitted,
            total,
            dueSoon: idx === 0 || a.courseId === 2,
          }
        })

      const roster = []
      for (const enr of enrollments) {
        if (!ownedCourseIds.has(String(enr.courseId))) continue
        const st = studentById.get(String(enr.studentId))
        const course = this.courses.find((c) => String(c.id) === String(enr.courseId))
        if (!st || !course) continue
        const courseAssigns = assignments.filter((a) => String(a.courseId) === String(enr.courseId))
        const primaryAssign = courseAssigns[0]
        const secondaryAssign = courseAssigns[1]
        const primarySub = primaryAssign
          ? submissions.find((s) => String(s.assignmentId) === String(primaryAssign.id) && String(s.studentId) === String(st.id))
          : null
        const secondarySub = secondaryAssign
          ? submissions.find((s) => String(s.assignmentId) === String(secondaryAssign.id) && String(s.studentId) === String(st.id))
          : null

        const primaryStatus = primarySub ? toInstructorSubmissionStatus(primarySub.status) : 'missing'
        const reviewStatus = primaryStatus === 'needs-review'
          ? 'needs-review'
          : primaryStatus === 'graded'
            ? 'reviewed'
            : 'not-submitted'
        const report = primarySub?.status === 'graded' && primarySub.score != null
          ? `${primarySub.score} / 100`
          : primarySub?.draftScore != null
            ? `${primarySub.draftScore} / 100 draft`
            : primaryStatus === 'needs-review'
              ? 'Submitted'
              : 'Not submitted'
        const sql = secondarySub
          ? (secondarySub.status === 'graded' ? 'Graded' : toInstructorSubmissionStatus(secondarySub.status) === 'needs-review' ? 'Submitted' : 'Pending')
          : '—'

        roster.push({
          id: `${enr.courseId}-${st.id}`,
          enrollmentId: enr.id,
          studentId: st.id,
          userId: st.userId ?? null,
          submissionId: primarySub?.id ?? null,
          courseId: enr.courseId,
          name: st.name,
          section: course.section,
          report,
          score: primarySub?.score ?? primarySub?.draftScore ?? null,
          reviewStatus,
          sql,
        })
      }
      this.students = roster

      const preserved =
        previousSelectedId != null
          ? this.courses.find((c) => String(c.id) === String(previousSelectedId))
          : null
      if (preserved) {
        this.selectedCourseId = preserved.id
        if (preserved.archived && this.tab === 'active' && !this.activeCourses.length) {
          this.tab = 'archived'
        }
      } else {
        const primary = pickInstructorCourse(ownedCourses, auth.user, faculty)
        const fallbackActive = this.courses.find((c) => !c.archived) ?? this.courses[0] ?? null
        this.selectedCourseId = primary?.id ?? fallbackActive?.id ?? null
      }
      this.loaded = true
    },

    setTab(t) {
      this.tab = t
      this.keepSelectionVisible()
    },
    keepSelectionVisible() {
      if (!this.visibleCourses.some((c) => String(c.id) === String(this.selectedCourseId))) {
        this.selectedCourseId = this.visibleCourses[0]?.id ?? null
      }
    },
    selectCourse(id) {
      const target = this.courses.find((c) => String(c.id) === String(id))
      if (target) {
        this.tab = target.archived ? 'archived' : 'active'
        this.selectedCourseId = target.id
      } else {
        this.selectedCourseId = id
      }
      this.assignError = ''
      try {
        if (typeof localStorage !== 'undefined' && this.selectedCourseId != null) {
          localStorage.setItem('turnly_instructor_course_id', String(this.selectedCourseId))
        }
      } catch {
        /* ignore storage errors */
      }
    },
    openRosterForCourse(courseId = null) {
      if (courseId != null) {
        this.selectCourse(courseId)
      }
      this.assignError = ''
      this.modal = { type: 'roster', id: this.selectedCourseId }
    },
    openModal(type, id = null) {
      this.assignError = ''
      if (type === 'roster' && id != null) {
        this.selectCourse(id)
      }
      this.modal = { type, id }
    },
    closeModal() {
      this.assignError = ''
      this.modal = null
    },

    toggleArchive(id) {
      const c = this.courses.find((x) => String(x.id) === String(id))
      if (!c) return
      const prevArchived = Boolean(c.archived)
      c.archived = !prevArchived
      this.keepSelectionVisible()
      this.closeModal()
      this.flash(c.archived ? `${c.code} archived` : `${c.code} restored`)
      void apiFetch(`courses/${c.id}`, {
        method: 'PATCH',
        body: { archived: c.archived },
      }).catch(() => {})
      const corrId = createCorrelationId()
      void logActivity({
        activity_type: 'USER_ACTION',
        module: 'Courses',
        action: 'UPDATE',
        description: c.archived ? `Archived course ${c.code}` : `Restored course ${c.code}`,
        reference_id: String(c.id),
      })
      void logAudit({
        event_category: 'ACADEMIC_RECORD',
        action: c.archived ? 'COURSE_ARCHIVED' : 'COURSE_RESTORED',
        target_type: 'COURSE',
        target_id: String(c.id),
        old_values: { code: c.code, archived: prevArchived },
        new_values: { code: c.code, archived: c.archived },
        status: 'SUCCESS',
        correlation_id: corrId,
      })
    },

    addStudent(input) {
      if (!this.selectedCourse) {
        this.assignError = 'Select an active course first.'
        return false
      }
      const isObj = input && typeof input === 'object'
      const rawName = isObj
        ? String(input.name || input.email || input.studentId || '').trim()
        : String(input || '').trim()
      if (!rawName) return false

      this.assignError = ''
      const q = rawName.toLowerCase()
      const matched = isObj
        ? input
        : this.studentDirectory.find(
            (st) =>
              st.name.toLowerCase() === q ||
              (st.email && st.email.toLowerCase() === q) ||
              (st.studentId && st.studentId.toLowerCase() === q)
          ) ?? null

      const tempStudentId = matched?.id ?? `stu-${Date.now()}`
      const name = matched?.name || rawName
      const alreadyEnrolled = this.courseStudents.some(
        (s) =>
          String(s.studentId) === String(tempStudentId) ||
          (matched?.userId != null && s.userId != null && String(s.userId) === String(matched.userId)) ||
          s.name.trim().toLowerCase() === name.trim().toLowerCase()
      )
      if (alreadyEnrolled) {
        this.flash(`${name} is already enrolled`)
        return false
      }

      const courseRef = this.selectedCourse
      const courseIdKey = this.selectedCourseId
      const tempEnrollmentId = `enr-${Date.now()}-${++uid}`
      const tempRowId = `${courseIdKey}-${tempStudentId}`

      let directoryEntry = matched
      if (!directoryEntry) {
        directoryEntry = {
          id: tempStudentId,
          userId: null,
          name,
          email: '',
          studentId: '',
          department: '',
          persisted: false,
        }
        this.studentDirectory.push(directoryEntry)
      }

      const optimisticRow = {
        id: tempRowId,
        enrollmentId: tempEnrollmentId,
        studentId: tempStudentId,
        userId: directoryEntry?.userId ?? null,
        submissionId: null,
        courseId: courseIdKey,
        name,
        section: courseRef.section,
        report: 'Not submitted',
        score: null,
        reviewStatus: 'not-submitted',
        sql: '—',
      }
      this.students.push(optimisticRow)
      courseRef.students += 1

      const parsedCourseId = Number(courseRef.id)
      const validCourseId =
        Number.isInteger(parsedCourseId) && parsedCourseId > 0 ? parsedCourseId : courseRef.id
      const parsedStudentId = Number(directoryEntry?.id)
      const validStudentId =
        Number.isInteger(parsedStudentId) && parsedStudentId > 0 ? parsedStudentId : undefined
      const parsedUserId = Number(directoryEntry?.userId)
      const validUserId =
        Number.isInteger(parsedUserId) && parsedUserId > 0 ? parsedUserId : undefined

      this.assigning = true
      this._lastEnrollPromise = (async () => {
        try {
          let resolvedStudentId = validStudentId
          if (!resolvedStudentId && !validUserId) {
            const createdStudent = await apiFetch('students', {
              method: 'POST',
              body: { userId: null, name },
            })
            const newId = Number(createdStudent?.id)
            if (Number.isInteger(newId) && newId > 0) {
              resolvedStudentId = newId
              directoryEntry.id = newId
              directoryEntry.persisted = true
            }
          }

          const enrollPayload = {
            courseId: validCourseId,
            ...(resolvedStudentId ? { studentId: resolvedStudentId } : {}),
            ...(validUserId ? { userId: validUserId } : {}),
          }
          const createdEnrollment = await apiFetch('enrollments', {
            method: 'POST',
            body: enrollPayload,
          })

          const realEnrollmentId = createdEnrollment?.id ?? createdEnrollment?.enrollmentId
          const realStudentId =
            createdEnrollment?.studentId ??
            createdEnrollment?.student?.studentId ??
            resolvedStudentId
          const targetRow = this.students.find((r) => r.id === tempRowId)
          if (targetRow) {
            if (realEnrollmentId != null) targetRow.enrollmentId = realEnrollmentId
            if (realStudentId != null) {
              targetRow.studentId = realStudentId
              targetRow.id = `${courseIdKey}-${realStudentId}`
              directoryEntry.id = realStudentId
              directoryEntry.persisted = true
            }
          }
        } catch (err) {
          const idx = this.students.findIndex((r) => r.id === tempRowId)
          if (idx >= 0) this.students.splice(idx, 1)
          courseRef.students = Math.max(0, courseRef.students - 1)
          const rawMsg = err?.data?.message ?? err?.response?._data?.message
          const msg = Array.isArray(rawMsg)
            ? rawMsg.join(' ')
            : typeof rawMsg === 'string' && rawMsg.trim()
              ? rawMsg.trim()
              : `Unable to enroll ${name}`
          this.assignError = msg
          this.flash(msg)
        } finally {
          this.assigning = false
        }
      })()

      const auth = useAuthStore()
      const corrId = createCorrelationId()
      void recordTransaction({
        type: 'Enrollment',
        actor: auth.user?.name || 'Instructor',
        actorRole: 'Instructor',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: `Assigned ${name} to ${courseRef.code} roster`,
        status: 'Success',
        course: `${courseRef.code} · ${courseRef.title}`,
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Courses',
        action: 'CREATE',
        description: `Assigned student ${name} to ${courseRef.code}`,
        reference_id: String(courseRef.id),
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACADEMIC_RECORD',
        action: 'STUDENT_COURSE_ASSIGNED',
        target_type: 'ENROLLMENT',
        target_id: String(courseRef.id),
        old_values: null,
        new_values: { studentName: name, courseId: courseRef.id, courseCode: courseRef.code },
        status: 'SUCCESS',
        correlation_id: corrId,
      })

      this.flash(`${name} added`)
      return true
    },
    removeStudent(id) {
      const i = this.students.findIndex((x) => String(x.id) === String(id))
      if (i < 0) return
      const [gone] = this.students.splice(i, 1)
      const courseCode = this.selectedCourse?.code || ''
      const courseId = this.selectedCourse?.id ?? gone.courseId
      if (this.selectedCourse) this.selectedCourse.students = Math.max(0, this.selectedCourse.students - 1)
      if (gone.enrollmentId) {
        void apiFetch(`enrollments/${gone.enrollmentId}`, { method: 'DELETE' }).catch(() => {})
      }
      const corrId = createCorrelationId()
      void logActivity({
        activity_type: 'USER_ACTION',
        module: 'Courses',
        action: 'DELETE',
        description: `Removed ${gone.name} from ${courseCode || 'course'} roster`,
        reference_id: String(courseId || gone.studentId),
      })
      void logAudit({
        event_category: 'ACADEMIC_RECORD',
        action: 'ENROLLMENT_REMOVED',
        target_type: 'ENROLLMENT',
        target_id: String(gone.enrollmentId || gone.id),
        old_values: { studentId: gone.studentId, studentName: gone.name, courseCode },
        new_values: null,
        status: 'SUCCESS',
        correlation_id: corrId,
      })
      this.flash(`${gone.name} removed`)
    },
    markReviewed(id, score) {
      const n = Number(score)
      if (score === '' || !(n >= 0 && n <= 100)) return this.flash('Enter a score from 0 to 100')
      const s = this.students.find((x) => String(x.id) === String(id))
      if (!s) return
      s.score = n
      s.reviewStatus = 'reviewed'
      s.report = `${n} / 100`
      if (s.submissionId) {
        void apiFetch(`submissions/${s.submissionId}`, {
          method: 'PATCH',
          body: { status: 'graded', score: n, draftScore: null },
        }).catch(() => {})
      }
      this.closeModal()
      this.flash(`${s.name} reviewed`)
    },

    async copyCode() {
      try { await navigator.clipboard.writeText(this.selectedCourse.enrollmentCode) } catch {}
      this.flash('Enrollment code copied')
    },
    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2200)
    }
  }
})
