import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/db', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchTables: vi.fn(),
  }
})

import { fetchTables } from '~/utils/db'
import { useNotifications } from '~/composables/useNotifications'
import { useAuthStore } from '~/stores/auth'
import NotificationModal from '~/components/layout/NotificationModal.vue'
import Topbar from '~/components/layout/Topbar.vue'

function createWorkspaceTables({
  assignments = [],
  submissions = [],
  feedback = [],
} = {}) {
  return {
    faculty: [
      { id: 1, userId: 3, name: 'Prof. Ada Reyes', email: 'ada@carsu.edu.ph' },
    ],
    students: [
      { id: 5, userId: 10, name: 'Mia Santos', email: 'mia@carsu.edu.ph' },
      { id: 6, userId: 20, name: 'Unenrolled Student', email: 'other@carsu.edu.ph' },
    ],
    courses: [
      { id: 101, code: 'IT202', name: 'Database Systems', facultyId: 1, archived: false },
      { id: 102, code: 'CS999', name: 'Other Course', facultyId: 99, archived: false },
    ],
    enrollments: [
      { id: 1, studentId: 5, courseId: 101, status: 'Active' },
    ],
    assignments,
    submissions,
    feedback,
    transactions: [],
  }
}

describe('Role-scoped notifications (Instructor <-> Student)', () => {
  beforeEach(() => {
    fetchTables.mockReset()
  })

  it('notifies ONLY enrolled students (never the instructor) when an instructor assigns a published assignment', async () => {
    const tables = createWorkspaceTables({
      assignments: [
        {
          id: 501,
          courseId: 101,
          title: 'Database Design Activity',
          status: 'published',
          createdAt: '2026-12-14T08:00:00Z',
          dueDate: '2026-12-20T23:59:00Z',
          maxPoints: 100,
        },
        {
          id: 502,
          courseId: 101,
          title: 'Unpublished Draft Quiz',
          status: 'draft',
          createdAt: '2026-12-14T08:30:00Z',
          dueDate: '2026-12-22T23:59:00Z',
          maxPoints: 50,
        },
        {
          id: 503,
          courseId: 102,
          title: 'Unenrolled Course Lab',
          status: 'published',
          createdAt: '2026-12-14T09:00:00Z',
          dueDate: '2026-12-25T23:59:00Z',
          maxPoints: 100,
        },
      ],
      submissions: [],
    })
    fetchTables.mockResolvedValue(tables)

    const auth = useAuthStore()
    const notifStore = useNotifications()

    // 1. Enrolled student sees ONLY the published assignment in their enrolled course
    auth.user = { id: 10, name: 'Mia Santos', email: 'mia@carsu.edu.ph', role: 'student' }
    await notifStore.loadNotifications()
    expect(notifStore.notifications).toHaveLength(1)
    expect(notifStore.notifications[0]).toMatchObject({
      id: 'assignment-501',
      kind: 'assignment',
      title: 'New assignment posted',
      to: '/student/assignments',
    })
    expect(notifStore.notifications[0].message).toContain('Database Design Activity')
    expect(notifStore.notifications[0].message).toContain('IT202')
    expect(notifStore.unreadCount).toBe(1)

    // 2. Unenrolled student sees 0 notifications
    auth.user = { id: 20, name: 'Unenrolled Student', email: 'other@carsu.edu.ph', role: 'student' }
    await notifStore.loadNotifications()
    expect(notifStore.notifications).toHaveLength(0)

    // 3. Instructor who assigned the assignment sees 0 assignment notifications
    auth.user = { id: 3, name: 'Prof. Ada Reyes', email: 'ada@carsu.edu.ph', role: 'instructor' }
    await notifStore.loadNotifications()
    expect(notifStore.notifications).toHaveLength(0)
    expect(notifStore.unreadCount).toBe(0)
  })

  it('notifies ONLY the course instructor (never the submitting student) when a student submits an assignment', async () => {
    const tables = createWorkspaceTables({
      assignments: [
        {
          id: 501,
          courseId: 101,
          title: 'Database Design Activity',
          status: 'published',
          createdAt: '2026-12-14T08:00:00Z',
          dueDate: '2026-12-20T23:59:00Z',
          maxPoints: 100,
        },
      ],
      submissions: [
        {
          id: 9001,
          assignmentId: 501,
          studentId: 5,
          status: 'submitted',
          submittedAt: '2026-12-14T10:30:00Z',
          score: null,
        },
      ],
    })
    fetchTables.mockResolvedValue(tables)

    const auth = useAuthStore()
    const notifStore = useNotifications()

    // 1. Submitting student receives 0 self-submission notifications (and pending reminder is cleared)
    auth.user = { id: 10, name: 'Mia Santos', email: 'mia@carsu.edu.ph', role: 'student' }
    await notifStore.loadNotifications()
    expect(notifStore.notifications).toHaveLength(0)
    expect(notifStore.unreadCount).toBe(0)

    // 2. Course instructor receives the student submission notification
    auth.user = { id: 3, name: 'Prof. Ada Reyes', email: 'ada@carsu.edu.ph', role: 'instructor' }
    await notifStore.loadNotifications()
    expect(notifStore.notifications).toHaveLength(1)
    expect(notifStore.notifications[0]).toMatchObject({
      kind: 'submission',
      title: 'Submission needs review',
      message: 'Mia Santos submitted Database Design Activity · IT202.',
      to: '/instructor/submissions',
    })
    expect(notifStore.unreadCount).toBe(1)
  })

  it('shows exact unread count in Topbar, clears unread badge when NotificationModal opens, and re-badges on new student submission', async () => {
    const initialTables = createWorkspaceTables({
      assignments: [
        {
          id: 501,
          courseId: 101,
          title: 'Database Design Activity',
          status: 'published',
          dueDate: '2026-12-20T23:59:00Z',
        },
      ],
      submissions: [
        {
          id: 9001,
          assignmentId: 501,
          studentId: 5,
          status: 'submitted',
          submittedAt: '2026-12-14T10:30:00Z',
        },
      ],
    })
    fetchTables.mockResolvedValue(initialTables)

    const auth = useAuthStore()
    auth.user = { id: 3, name: 'Prof. Ada Reyes', email: 'ada@carsu.edu.ph', role: 'instructor' }

    const wrapper = mount(Topbar, {
      global: {
        stubs: {
          LazyCommonCommandPalette: true,
          NotificationModal,
        },
      },
    })
    await flushPromises()

    // Unread badge shows "1" for the student's submission
    expect(wrapper.find('.notif-count').text()).toBe('1')

    // Opening NotificationModal displays the student submission (no assignment categories) and marks it seen
    await wrapper.find('.notification-anchor > button.icon-btn').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Mia Santos submitted Database Design Activity · IT202.')
    const optionLabels = wrapper.findAll('#notification-panel select option').map((o) => o.text())
    expect(optionLabels).toEqual(['All (1)', 'Submissions (1)'])

    // Unread badge is now cleared (no .notif-count or fake .notif-dot)
    expect(wrapper.find('.notif-count').exists()).toBe(false)
    expect(wrapper.find('.notif-dot').exists()).toBe(false)

    // Close panel, then a second student submission arrives -> unread badge increments to 1 again
    await wrapper.find('.notification-close').trigger('click')
    fetchTables.mockResolvedValue(
      createWorkspaceTables({
        assignments: initialTables.assignments,
        submissions: [
          ...initialTables.submissions,
          {
            id: 9002,
            assignmentId: 501,
            studentId: 5,
            status: 'late',
            submittedAt: '2026-12-21T01:00:00Z',
          },
        ],
      })
    )
    await useNotifications().loadNotifications()
    await flushPromises()
    expect(wrapper.find('.notif-count').text()).toBe('1')
  })
})
