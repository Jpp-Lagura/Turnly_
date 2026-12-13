import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'

function getErrorMessage(error, fallback) {
  const message = error?.data?.message ?? error?.response?._data?.message
  if (Array.isArray(message)) return message.join(' ')
  return typeof message === 'string' && message ? message : fallback
}

export const useAdminDepartmentsStore = defineStore('admin-departments', {
  state: () => ({
    departments: [],
    faculty: [],
    courses: [],
    loading: true,
    refreshing: false,
    saving: false,
    error: '',
    createError: '',
    assignmentError: '',
    notice: '',
    query: '',
    statusFilter: 'all',
  }),

  getters: {
    rows: (state) => state.departments.map((department) => {
      const normalizedName = String(department.departmentName || '').trim().toLowerCase()
      const assignedFaculty = state.faculty.filter(
        (member) => String(member.department || '').trim().toLowerCase() === normalizedName
      )
      const facultyIds = new Set(assignedFaculty.map((member) => String(member.id)))
      const activeCourses = state.courses.filter(
        (course) => facultyIds.has(String(course.facultyId)) && course.archived !== true
      )
      return {
        ...department,
        assignedFaculty,
        activeCourses,
        status: assignedFaculty.length ? 'Active' : 'Unassigned',
      }
    }),

    filteredRows() {
      const search = this.query.trim().toLowerCase()
      return this.rows.filter((row) => {
        const matchesStatus = this.statusFilter === 'all' ||
          (this.statusFilter === 'active' ? row.status === 'Active' : row.status === 'Unassigned')
        const searchText = [
          row.departmentName,
          row.code,
          row.description,
          ...row.assignedFaculty.map((member) => member.name),
        ].join(' ').toLowerCase()
        return matchesStatus && (!search || searchText.includes(search))
      })
    },

    assignedInstructorCount() {
      return new Set(
        this.rows.flatMap((row) => row.assignedFaculty.map((member) => String(member.id)))
      ).size
    },

    needsInstructorCount: (state) =>
      state.departments.filter((department) =>
        !state.faculty.some(
          (member) => String(member.department || '').trim().toLowerCase() ===
            String(department.departmentName || '').trim().toLowerCase()
        )
      ).length,

    activeCourseCount() {
      return this.rows.reduce((total, row) => total + row.activeCourses.length, 0)
    },

    instructorOptions: (state) =>
      state.faculty.filter((member) => member.userId != null),
  },

  actions: {
    async load(manual = false) {
      if (manual) this.refreshing = true
      else this.loading = true
      this.error = ''

      try {
        const [departments, faculty, courses] = await Promise.all([
          apiFetch('departments'),
          apiFetch('faculty'),
          apiFetch('courses'),
        ])
        if (!Array.isArray(departments) || !Array.isArray(faculty) || !Array.isArray(courses)) {
          throw new TypeError('The departments, faculty, and courses endpoints must return arrays.')
        }
        this.departments = departments
        this.faculty = faculty
        this.courses = courses
        if (manual) this.notice = 'Departments refreshed'
        return true
      } catch (error) {
        this.error = getErrorMessage(error, 'Unable to load department data from the server.')
        return false
      } finally {
        this.loading = false
        this.refreshing = false
      }
    },

    clearCreateError() {
      this.createError = ''
    },

    clearAssignmentError() {
      this.assignmentError = ''
    },

    dismissNotice() {
      this.notice = ''
    },

    async createDepartment(form) {
      const departmentName = form.departmentName.trim()
      this.createError = ''
      if (this.departments.some((department) =>
        String(department.departmentName).trim().toLowerCase() === departmentName.toLowerCase()
      )) {
        this.createError = 'A department with this name already exists.'
        return { ok: false }
      }

      const selectedInstructor = this.instructorOptions.find(
        (member) => String(member.userId) === String(form.instructorUserId)
      )
      this.saving = true
      try {
        await apiFetch('departments', {
          method: 'POST',
          body: {
            departmentName,
            ...(form.code ? { code: form.code } : {}),
            ...(form.description ? { description: form.description } : {}),
          },
        })

        if (selectedInstructor?.userId != null) {
          try {
            await apiFetch(`users/${encodeURIComponent(selectedInstructor.userId)}`, {
              method: 'PATCH',
              body: { department: departmentName },
            })
          } catch (error) {
            await this.load()
            this.notice = `Department created, but instructor assignment failed: ${getErrorMessage(error, 'Please try again.')}`
            return { ok: true, assignmentFailed: true }
          }
        }

        await this.load()
        this.notice = selectedInstructor
          ? `${departmentName} created and ${selectedInstructor.name} assigned`
          : `${departmentName} created`
        return { ok: true, assignmentFailed: false }
      } catch (error) {
        this.createError = getErrorMessage(error, 'Unable to create the department.')
        return { ok: false }
      } finally {
        this.saving = false
      }
    },

    async assignInstructor(department, instructorUserId) {
      this.assignmentError = ''
      const selectedInstructor = this.instructorOptions.find(
        (member) => String(member.userId) === String(instructorUserId)
      )
      if (!department || !selectedInstructor) {
        this.assignmentError = 'Select an instructor to assign.'
        return false
      }

      this.saving = true
      try {
        await apiFetch(`users/${encodeURIComponent(selectedInstructor.userId)}`, {
          method: 'PATCH',
          body: { department: department.departmentName },
        })
        const refreshed = await this.load()
        this.notice = refreshed
          ? `${selectedInstructor.name} assigned to ${department.departmentName}`
          : `Instructor assigned to ${department.departmentName}, but the table could not refresh.`
        return true
      } catch (error) {
        this.assignmentError = getErrorMessage(error, 'Unable to assign this instructor.')
        return false
      } finally {
        this.saving = false
      }
    },
  },
})
