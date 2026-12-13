import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { ensureInstructorFacultyRecord as ensureFacultyRecord, fetchTables } from '~/utils/db'

export const useAdminCoursesStore = defineStore('admin-courses', {
  state: () => ({
    courses: [],
    users: [],
    faculty: [],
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
        const tables = await fetchTables(['courses', 'users', 'faculty', 'enrollments', 'assignments'])
        this.courses = tables.courses
        this.users = tables.users
        this.faculty = tables.faculty
        this.enrollments = tables.enrollments
        this.assignments = tables.assignments
        return true
      } catch (error) {
        this.error = error?.message || 'Unable to load courses and instructor accounts from JSON DB.'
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
  },
})
