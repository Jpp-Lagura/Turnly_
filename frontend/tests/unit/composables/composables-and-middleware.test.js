import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/student-submission', () => ({
  submitStudentAssignment: vi.fn(),
}))
vi.mock('~/utils/db', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchTables: vi.fn().mockResolvedValue({
      students: [],
      enrollments: [],
      courses: [],
      assignments: [],
      submissions: [],
      feedback: [],
      faculty: [],
      rubricScores: [],
    }),
  }
})

import { submitStudentAssignment } from '~/utils/student-submission'
import { useToast } from '~/composables/useToast'
import { useEscapeKey } from '~/composables/useEscapeKey'
import { useFocusTrap } from '~/composables/useFocusTrap'
import { useStudentSubmissionFlow } from '~/composables/useStudentSubmissionFlow'
import { useAuthStore } from '~/stores/auth'
import { useSubmissionsStore } from '~/stores/students-submissions'
import authMiddleware from '~/middleware/auth'
import guestMiddleware from '~/middleware/guest'
import { routeState } from '../../setup/nuxt-globals'

describe('composables and route middleware', () => {
  describe('useToast', () => {
    it('shows a reactive message, resets timer on subsequent calls, and clears after duration', () => {
      vi.useFakeTimers()
      let api
      const Host = defineComponent({
        setup() {
          api = useToast(2000)
          return () => h('div', api.toast.value)
        },
      })

      const wrapper = mount(Host)
      expect(api.toast.value).toBe('')

      api.showToast('Draft saved')
      expect(api.toast.value).toBe('Draft saved')

      vi.advanceTimersByTime(1500)
      api.showToast('Assignment published')
      expect(api.toast.value).toBe('Assignment published')

      // 1000ms after second toast (< 2000ms), it should still be visible
      vi.advanceTimersByTime(1000)
      expect(api.toast.value).toBe('Assignment published')

      vi.advanceTimersByTime(1000)
      expect(api.toast.value).toBe('')
      wrapper.unmount()
    })
  })

  describe('useEscapeKey', () => {
    it('triggers handler only on Escape keydown and detaches listener on unmount', () => {
      const onEsc = vi.fn()
      const Host = defineComponent({
        setup() {
          useEscapeKey(onEsc)
          return () => h('div')
        },
      })

      const wrapper = mount(Host)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      expect(onEsc).not.toHaveBeenCalled()

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(onEsc).toHaveBeenCalledTimes(1)

      wrapper.unmount()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(onEsc).toHaveBeenCalledTimes(1)
    })
  })

  describe('useFocusTrap', () => {
    it('focuses initial control, wraps Tab and Shift+Tab within modal, closes on Escape, and restores trigger focus', async () => {
      // jsdom does not implement CSS layout, so offsetParent defaults to null
      vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)

      const trigger = document.createElement('button')
      trigger.textContent = 'Open Modal'
      document.body.appendChild(trigger)
      trigger.focus()

      const isOpen = ref(false)
      const onClose = vi.fn(() => {
        isOpen.value = false
      })

      const ModalHost = defineComponent({
        setup() {
          const containerRef = ref(null)
          useFocusTrap(containerRef, isOpen, {
            onClose,
            initialFocusSelector: '#preferred-input',
          })
          return () =>
            isOpen.value
              ? h('div', { ref: containerRef }, [
                  h('button', { id: 'first-btn', type: 'button' }, 'First'),
                  h('input', { id: 'preferred-input', type: 'text' }),
                  h('button', { id: 'disabled-btn', type: 'button', disabled: true }, 'Disabled'),
                  h('button', { id: 'last-btn', type: 'button' }, 'Last'),
                ])
              : null
        },
      })

      const wrapper = mount(ModalHost, { attachTo: document.body })

      isOpen.value = true
      await nextTick()
      await nextTick()
      expect(document.activeElement?.id).toBe('preferred-input')

      // Tab from last focusable control should wrap back to first
      const lastBtn = document.getElementById('last-btn')
      lastBtn.focus()
      const forwardTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      window.dispatchEvent(forwardTab)
      expect(forwardTab.defaultPrevented).toBe(true)
      expect(document.activeElement?.id).toBe('first-btn')

      // Shift+Tab from first focusable control should wrap to last
      const backwardTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
      window.dispatchEvent(backwardTab)
      expect(backwardTab.defaultPrevented).toBe(true)
      expect(document.activeElement?.id).toBe('last-btn')

      // Escape dismisses and restores focus to original trigger
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      expect(onClose).toHaveBeenCalledTimes(1)
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(trigger)

      wrapper.unmount()
      trigger.remove()
    })
  })

  describe('useStudentSubmissionFlow', () => {
    it('manages opening, submitting, retry preservation on denial, and navigation to My Submissions', async () => {
      const auth = useAuthStore()
      auth.user = { id: 10, name: 'Mia Santos', role: 'student' }
      routeState.path = '/student/assignments'

      const onSuccess = vi.fn()
      const flow = useStudentSubmissionFlow({ onSuccess })

      flow.openSubmission({
        id: 'a-42',
        title: 'SQL Joins Lab',
        courseCode: 'IT202',
        dueDate: '2026-10-20T23:59:00Z',
        status: 'Pending',
        maxPoints: 50,
      })

      expect(flow.activeAssignment.value).toMatchObject({
        id: 'a-42',
        title: 'SQL Joins Lab',
        courseCode: 'IT202',
        status: 'pending',
        maxPoints: 50,
      })

      // Simulate denied outcome first to verify retryFromDenied preserves target & draftNote
      submitStudentAssignment.mockResolvedValueOnce({
        outcome: 'denied',
        ok: false,
        code: 'SERVER_ERROR',
        canRetry: true,
      })

      await flow.handleUploadSubmit({
        file: { name: 'joins.pdf', size: 2048 },
        note: 'Includes inner and outer joins',
      })

      expect(flow.activeAssignment.value).toBeNull()
      expect(flow.result.value?.outcome).toBe('denied')

      flow.retryFromDenied()
      expect(flow.result.value).toBeNull()
      expect(flow.activeAssignment.value?.id).toBe('a-42')
      expect(flow.draftNote.value).toBe('Includes inner and outer joins')

      // Now simulate successful upload
      submitStudentAssignment.mockImplementationOnce(async ({ onAfterSave }) => {
        if (onAfterSave) await onAfterSave()
        return { outcome: 'success', ok: true, code: 'SUBMITTED_ON_TIME' }
      })

      await flow.handleUploadSubmit({
        file: { name: 'joins.pdf', size: 2048 },
        note: 'Includes inner and outer joins',
      })

      expect(onSuccess).toHaveBeenCalledTimes(1)
      expect(flow.result.value?.outcome).toBe('success')

      const subStore = useSubmissionsStore()
      subStore.query = 'stale filter'
      await flow.goToSubmissions()

      expect(subStore.query).toBe('')
      expect(globalThis.navigateTo).toHaveBeenCalledWith('/student/submissions')
    })

    it('reloads submissions in-place instead of calling navigateTo when already on /student/submissions', async () => {
      routeState.path = '/student/submissions'
      const flow = useStudentSubmissionFlow()
      expect(flow.isOnSubmissionsPage.value).toBe(true)

      await flow.goToSubmissions()
      expect(globalThis.navigateTo).not.toHaveBeenCalled()
    })
  })

  describe('auth and guest route middleware', () => {
    it('redirects unauthenticated visitors to /auth', () => {
      authMiddleware({ path: '/student/dashboard', meta: { role: 'student' } })
      expect(globalThis.navigateTo).toHaveBeenCalledWith('/auth')
    })

    it('redirects authenticated users away from unauthorized role routes to their own dashboard', () => {
      localStorage.setItem(
        'turnly_user',
        JSON.stringify({ id: 7, name: 'Mia', role: 'student' })
      )
      localStorage.setItem('turnly_access_token', 'student-token')

      authMiddleware({ path: '/admin/users', meta: { role: 'admin' } })
      expect(globalThis.navigateTo).toHaveBeenCalledWith('/student/dashboard')
    })

    it('allows authenticated users whose role matches to.meta.role', () => {
      localStorage.setItem(
        'turnly_user',
        JSON.stringify({ id: 1, name: 'Admin', role: 'admin' })
      )
      localStorage.setItem('turnly_access_token', 'admin-token')

      const res = authMiddleware({ path: '/admin/auditlogs', meta: { role: 'admin' } })
      expect(res).toBeUndefined()
      expect(globalThis.navigateTo).not.toHaveBeenCalled()
    })

    it('redirects signed-in users away from guest-only pages (/auth)', () => {
      sessionStorage.setItem(
        'turnly_user',
        JSON.stringify({ id: 3, name: 'Prof. Reyes', role: 'instructor' })
      )
      sessionStorage.setItem('turnly_access_token', 'instructor-token')

      guestMiddleware()
      expect(globalThis.navigateTo).toHaveBeenCalledWith('/instructor/dashboard')
    })
  })
})
