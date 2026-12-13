import { computed, ref, shallowRef } from 'vue'
import { useStudentDashboardStore } from '~/stores/student-dashboard'
import { useAssignmentsStore } from '~/stores/students-assignments'
import { useSubmissionsStore } from '~/stores/students-submissions'
import { useCoursesStore } from '~/stores/students-courses'
import { submitStudentAssignment } from '~/utils/student-submission'

export function useStudentSubmissionFlow(options = {}) {
  const auth = useAuthStore()
  const route = useRoute()

  const activeAssignment = ref(null)
  const draftNote = ref('')
  const submitting = ref(false)
  const result = shallowRef(null)

  const isOnSubmissionsPage = computed(() => route.path.startsWith('/student/submissions'))

  async function syncStudentStores() {
    const dashStore = useStudentDashboardStore()
    const assignmentsStore = useAssignmentsStore()
    const submissionsStore = useSubmissionsStore()
    const coursesStore = useCoursesStore()

    await Promise.allSettled([
      dashStore.fetchAll(true),
      assignmentsStore.load(true),
      submissionsStore.load(true),
      coursesStore.load(true),
    ])
  }

  function openSubmission(assignment, initialNote = '') {
    if (!assignment) return
    result.value = null
    draftNote.value = typeof initialNote === 'string' ? initialNote : (assignment.comment || '')
    activeAssignment.value = {
      id: assignment.assignmentId ?? assignment.id,
      title: assignment.title || assignment.assignment || 'Assignment',
      courseCode: assignment.courseCode || assignment.course || '',
      courseName: assignment.courseName || '',
      dueDate: assignment.dueDate || null,
      status: String(assignment.rawStatus || assignment.status || 'pending').toLowerCase(),
      maxPoints: assignment.maxPoints ?? assignment.maxGrade ?? assignment.points ?? 100,
    }
  }

  function closeUpload() {
    if (submitting.value) return
    activeAssignment.value = null
  }

  async function handleUploadSubmit({ file, note }) {
    const target = activeAssignment.value
    if (!target || submitting.value) return

    submitting.value = true
    draftNote.value = note || ''

    try {
      const outcome = await submitStudentAssignment({
        assignmentId: target.id,
        file,
        note: draftNote.value,
        assignmentMeta: target,
        authUser: auth.user,
        onAfterSave: async () => {
          await syncStudentStores()
          if (typeof options.onSuccess === 'function') {
            await options.onSuccess(target)
          }
        },
      })

      activeAssignment.value = null
      result.value = {
        ...outcome,
        _targetAssignment: target,
      }
    } finally {
      submitting.value = false
    }
  }

  function closeResult() {
    result.value = null
    draftNote.value = ''
  }

  function retryFromDenied() {
    const target = result.value?._targetAssignment
    const preservedNote = draftNote.value
    result.value = null
    if (target) {
      activeAssignment.value = target
      draftNote.value = preservedNote
    }
  }

  async function goToSubmissions() {
    const submissionsStore = useSubmissionsStore()
    submissionsStore.resetFilters()
    result.value = null
    draftNote.value = ''
    if (!isOnSubmissionsPage.value) {
      await navigateTo('/student/submissions')
    } else {
      await submissionsStore.load(true)
    }
  }

  return {
    activeAssignment,
    draftNote,
    submitting,
    result,
    isOnSubmissionsPage,
    openSubmission,
    closeUpload,
    handleUploadSubmit,
    closeResult,
    retryFromDenied,
    goToSubmissions,
  }
}
