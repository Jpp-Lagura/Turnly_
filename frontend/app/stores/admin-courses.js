import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { ensureInstructorFacultyRecord as ensureFacultyRecord, fetchTables } from '~/utils/db'

export const useAdminCoursesStore = defineStore('admin-courses', {
  state: () => ({
    courses: [],
    users: [],
    faculty: [],
    students: [],
    enrollments: [],
    assignments: [],
    loading: true,
    saving: false,
    error: '',
  }),

  actions: {
    async load() {
      this.loading = true
      this.error = ''
      try {
        const [tables, studentsList] = await Promise.all([
          fetchTables(['courses', 'users', 'faculty', 'enrollments', 'assignments']),
          Promise.resolve(apiFetch('students')).catch(() => []),
        ])
        this.courses = tables.courses
        this.users = tables.users
        this.faculty = tables.faculty
        this.enrollments = tables.enrollments
        this.assignments = tables.assignments
        this.students = Array.isArray(studentsList) ? studentsList : (tables.students ?? [])
        return true
      } catch (error) {
        this.error = error?.message || 'Unable to load courses and instructor accounts.'
        return false
      } finally {
        this.loading = false
      }
    },

    async createCourse(course) {
      const created = await apiFetch('courses', { method: 'POST', body: course })
      const savedCourse = created || course
      this.courses.unshift(savedCourse)
      return savedCourse
    },

    async updateCourse(courseId, updates) {
      await apiFetch(`courses/${encodeURIComponent(courseId)}`, {
        method: 'PATCH',
        body: updates,
      })
      const index = this.courses.findIndex((course) => String(course.id) === String(courseId))
      if (index >= 0) this.courses[index] = { ...this.courses[index], ...updates }
    },

    async ensureInstructorFacultyRecord(user) {
      const faculty = await ensureFacultyRecord(user, this.faculty)
      if (!faculty) return null
      const index = this.faculty.findIndex((item) => String(item.id) === String(faculty.id))
      if (index >= 0) this.faculty[index] = faculty
      else this.faculty.push(faculty)
      return faculty
    },

    async enrollStudent({ courseId, studentId, userId }) {
      const parsedCourseId = Number(courseId)
      const parsedStudentId = studentId != null ? Number(studentId) : Number.NaN
      const parsedUserId = userId != null ? Number(userId) : Number.NaN
      const payload = {
        courseId: Number.isInteger(parsedCourseId) && parsedCourseId > 0 ? parsedCourseId : courseId,
        ...(Number.isInteger(parsedStudentId) && parsedStudentId > 0 ? { studentId: parsedStudentId } : {}),
        ...(Number.isInteger(parsedUserId) && parsedUserId > 0 ? { userId: parsedUserId } : {}),
      }
      const created = await apiFetch('enrollments', {
        method: 'POST',
        body: payload,
      })
      const record = {
        ...created,
        id: created?.id ?? created?.enrollmentId,
        enrollmentId: created?.enrollmentId ?? created?.id,
        courseId: created?.courseId ?? payload.courseId,
        studentId: created?.studentId ?? payload.studentId,
        status: created?.status ?? 'Active',
      }
      const existingIdx = this.enrollments.findIndex(
        (e) => String(e.id ?? e.enrollmentId) === String(record.id)
      )
      if (existingIdx >= 0) this.enrollments[existingIdx] = record
      else this.enrollments.unshift(record)

      const returnedStudent = created?.student
      const resolvedStuId = returnedStudent?.studentId ?? record.studentId
      if (
        resolvedStuId != null &&
        !this.students.some((s) => String(s.id) === String(resolvedStuId))
      ) {
        this.students.push({
          id: resolvedStuId,
          userId: returnedStudent?.userId ?? payload.userId ?? null,
          name: returnedStudent?.name ?? 'Student',
          studentId: returnedStudent?.studentNumber ?? '',
        })
      }
      return record
    },

    async unenrollStudent(enrollmentId) {
      await apiFetch(`enrollments/${encodeURIComponent(enrollmentId)}`, {
        method: 'DELETE',
      })
      this.enrollments = this.enrollments.filter(
        (e) => String(e.id ?? e.enrollmentId) !== String(enrollmentId)
      )
    },
  },
})
