<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import {
  Bell,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  MessageSquareText,
  Megaphone,
  RefreshCw,
  X,
} from 'lucide-vue-next'
import { useEscapeKey } from '~/composables/useEscapeKey'
import { useSettingsStore } from '~/stores/settings'
import {
  fetchTables,
  filterInstructorCourses,
  resolveStudentRecord,
  toInstructorSubmissionStatus,
} from '~/utils/db'

type NotificationKind = 'assignment' | 'submission' | 'grade' | 'feedback' | 'announcement'
type Category = NotificationKind | 'all'
type NotificationItem = Readonly<{
  id: string
  kind: NotificationKind
  title: string
  message: string
  date: string | null
  to: string
}>

const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const settings = useSettingsStore()
const notifications = ref<NotificationItem[]>([])
const activeCategory = ref<Category>('all')
const loading = ref(true)
const error = ref('')

const userRole = computed(() => String(auth.user?.role ?? '').toLowerCase())

const isDarkTheme = computed(() => {
  const theme = settings.saved.appearance.theme
  if (theme === 'dark') return true
  if (theme === 'light') return false
  if (import.meta.client) {
    if (document.documentElement.dataset.theme === 'dark') return true
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  }
  return false
})

const headerSubtitle = computed(() => {
  if (userRole.value === 'admin') return 'Platform activity, submissions, and alerts'
  if (userRole.value === 'instructor') return 'Pending reviews and course deadlines'
  return 'Assignments, submissions, grades, and feedback'
})

const categoryCounts = computed(() => {
  const counts: Record<Category, number> = {
    all: notifications.value.length,
    assignment: 0,
    submission: 0,
    grade: 0,
    feedback: 0,
    announcement: 0,
  }
  for (const item of notifications.value) {
    counts[item.kind] += 1
  }
  return counts
})

const categories = computed<{ id: Category; label: string }[]>(() => {
  const isAdmin = userRole.value === 'admin'
  return [
    { id: 'all', label: `All (${categoryCounts.value.all})` },
    { id: 'assignment', label: `${isAdmin ? 'Courses & Assignments' : 'Assignments'} (${categoryCounts.value.assignment})` },
    { id: 'submission', label: `Submissions (${categoryCounts.value.submission})` },
    { id: 'grade', label: `Grades (${categoryCounts.value.grade})` },
    { id: 'feedback', label: `Feedback (${categoryCounts.value.feedback})` },
    { id: 'announcement', label: `${isAdmin ? 'System & Security' : 'Announcements'} (${categoryCounts.value.announcement})` },
  ]
})

const notificationIcons: Record<NotificationKind, Component> = {
  assignment: CalendarClock,
  submission: ClipboardCheck,
  grade: GraduationCap,
  feedback: MessageSquareText,
  announcement: Megaphone,
}

const visibleNotifications = computed(() =>
  activeCategory.value === 'all'
    ? notifications.value
    : notifications.value.filter(item => item.kind === activeCategory.value)
)

const emptyStateMessage = computed(() => {
  if (activeCategory.value === 'announcement') {
    return userRole.value === 'admin'
      ? 'No system or security activity recorded yet.'
      : 'No course announcements are available.'
  }
  if (activeCategory.value !== 'all') {
    return 'No notifications in this category.'
  }
  return 'You’re all caught up.'
})

function parseDateValue(value: string | null) {
  if (!value) return null
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

function dateLabel(value: string | null) {
  const date = parseDateValue(value)
  if (!date) return ''
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function sortNotifications(items: NotificationItem[]) {
  return [...items].sort((a, b) =>
    (parseDateValue(b.date)?.getTime() ?? 0) - (parseDateValue(a.date)?.getTime() ?? 0)
  )
}

async function loadStudentNotifications() {
  const { students, courses, enrollments, assignments, submissions, feedback } = await fetchTables([
    'students',
    'courses',
    'enrollments',
    'assignments',
    'submissions',
    'feedback',
  ])

  const userId = auth.user?.id
  if (userId == null) throw new Error('A signed-in user is required to load notifications.')

  const student = resolveStudentRecord(students, userId)
  if (!student) {
    notifications.value = []
    return
  }

  const courseById = new Map(courses.map((c: any) => [String(c.id), c]))
  const assignmentById = new Map(assignments.map((a: any) => [String(a.id), a]))
  const enrolledCourseIds = new Set(
    enrollments
      .filter((e: any) => String(e.studentId) === String(student.id))
      .map((e: any) => String(e.courseId))
  )
  const mySubs = submissions.filter((s: any) => String(s.studentId) === String(student.id))
  const subById = new Map(mySubs.map((s: any) => [String(s.id), s]))
  const seenAssignmentIds = new Set<string>()

  const items: NotificationItem[] = []
  for (const sub of mySubs) {
    const assignment: any = assignmentById.get(String(sub.assignmentId))
    if (!assignment) continue
    seenAssignmentIds.add(String(assignment.id))
    const course: any = courseById.get(String(assignment.courseId))
    const courseCode = course?.code || ''
    const status = String(sub.status ?? '').toLowerCase()
    const due = parseDateValue(assignment.dueDate ?? null)

    if (['pending', 'due-soon', 'overdue', 'needs-revision'].includes(status)) {
      const overdue = status === 'overdue' || (due !== null && due.getTime() < Date.now())
      items.push({
        id: `assignment-${assignment.id}`,
        kind: 'assignment',
        title: status === 'needs-revision' ? 'Revision requested' : overdue ? 'Assignment overdue' : 'Upcoming assignment',
        message: `${assignment.title} · ${courseCode} · Due ${dateLabel(assignment.dueDate)}`,
        date: assignment.dueDate ?? null,
        to: '/student/assignments',
      })
    } else if (['submitted', 'late'].includes(status)) {
      items.push({
        id: `submission-${sub.id}`,
        kind: 'submission',
        title: status === 'late' ? 'Late submission received' : 'Submission received',
        message: `${assignment.title} · ${courseCode}`,
        date: sub.submittedAt ?? null,
        to: '/student/submissions',
      })
    } else if (status === 'graded' && sub.score != null) {
      items.push({
        id: `grade-${sub.id}`,
        kind: 'grade',
        title: 'Grade posted',
        message: `${assignment.title} · ${courseCode} · ${sub.score} / ${assignment.maxPoints ?? 100}`,
        date: sub.submittedAt ?? null,
        to: '/student/grades',
      })
    }
  }

  for (const assignment of assignments as any[]) {
    if (!enrolledCourseIds.has(String(assignment.courseId)) || seenAssignmentIds.has(String(assignment.id))) {
      continue
    }
    const course: any = courseById.get(String(assignment.courseId))
    const courseCode = course?.code || ''
    const due = parseDateValue(assignment.dueDate ?? null)
    const overdue = due !== null && due.getTime() < Date.now()
    items.push({
      id: `assignment-${assignment.id}`,
      kind: 'assignment',
      title: overdue ? 'Assignment overdue' : 'Upcoming assignment',
      message: `${assignment.title} · ${courseCode} · Due ${dateLabel(assignment.dueDate)}`,
      date: assignment.dueDate ?? null,
      to: '/student/assignments',
    })
  }

  for (const fb of feedback as any[]) {
    const sub: any = subById.get(String(fb.submissionId))
    if (!sub) continue
    const assignment: any = assignmentById.get(String(sub.assignmentId))
    if (!assignment) continue
    const course: any = courseById.get(String(assignment.courseId))
    items.push({
      id: `feedback-${fb.id}`,
      kind: 'feedback',
      title: 'Instructor feedback',
      message: `${assignment.title} · ${course?.code || ''} · ${fb.comment}`,
      date: fb.createdAt ?? null,
      to: '/student/submissions',
    })
  }

  notifications.value = sortNotifications(items)
}

async function loadInstructorNotifications() {
  const { courses, assignments, submissions, students, faculty } = await fetchTables([
    'courses',
    'assignments',
    'submissions',
    'students',
    'faculty',
  ])

  const ownedCourses = filterInstructorCourses(courses, auth.user, faculty)
  const ownedCourseIds = new Set(ownedCourses.map((c: any) => String(c.id)))
  const courseById = new Map(ownedCourses.map((c: any) => [String(c.id), c]))
  const courseAssigns = ownedCourseIds.size
    ? assignments.filter((a: any) => ownedCourseIds.has(String(a.courseId)))
    : []
  const assignById = new Map(courseAssigns.map((a: any) => [String(a.id), a]))
  const studentById = new Map(students.map((s: any) => [String(s.id), s.name]))

  const items: NotificationItem[] = []
  for (const sub of submissions as any[]) {
    if (!assignById.has(String(sub.assignmentId))) continue
    if (toInstructorSubmissionStatus(sub.status) !== 'needs-review') continue
    const assignment: any = assignById.get(String(sub.assignmentId))
    items.push({
      id: `submission-${sub.id}`,
      kind: 'submission',
      title: 'Submission needs review',
      message: `${studentById.get(String(sub.studentId)) ?? 'A student'} submitted ${assignment?.title ?? 'an assignment'}.`,
      date: sub.submittedAt ?? null,
      to: '/instructor/submissions',
    })
  }

  for (const assignment of courseAssigns as any[]) {
    const course: any = courseById.get(String(assignment.courseId))
    const courseCode = course?.code || ''
    const due = parseDateValue(assignment.dueDate ?? null)
    const overdue = due !== null && due.getTime() < Date.now()
    items.push({
      id: `assignment-${assignment.id}`,
      kind: 'assignment',
      title: overdue ? 'Assignment deadline passed' : 'Upcoming assignment deadline',
      message: `${assignment.title} · ${courseCode} · Due ${dateLabel(assignment.dueDate)}`,
      date: assignment.dueDate ?? null,
      to: '/instructor/assignments',
    })
  }

  notifications.value = sortNotifications(items)
}

function mapAdminTransactionKind(typeValue: string): { kind: NotificationKind; to: string } {
  const lower = typeValue.toLowerCase()
  if (lower.includes('submission')) return { kind: 'submission', to: '/admin/transactions' }
  if (lower.includes('grade')) return { kind: 'grade', to: '/admin/transactions' }
  if (lower.includes('feedback')) return { kind: 'feedback', to: '/admin/transactions' }
  if (lower.includes('assign') || lower.includes('enroll') || lower.includes('course')) {
    return { kind: 'assignment', to: '/admin/transactions' }
  }
  if (lower.includes('user')) return { kind: 'announcement', to: '/admin/users' }
  if (lower.includes('setting')) return { kind: 'announcement', to: '/admin/settings' }
  return { kind: 'announcement', to: '/admin/auditlogs' }
}

async function loadAdminNotifications() {
  const { transactions } = await fetchTables(['transactions'])

  const items: NotificationItem[] = (transactions as any[]).map((tx) => {
    const typeText = String(tx.type ?? 'System activity')
    const mapped = mapAdminTransactionKind(typeText)
    const summaryParts = [tx.actor || 'System', tx.description, tx.course].filter(Boolean)
    return {
      id: `tx-${tx.id}`,
      kind: mapped.kind,
      title: typeText,
      message: summaryParts.join(' · '),
      date: tx.time ?? null,
      to: mapped.to,
    }
  })

  notifications.value = sortNotifications(items).slice(0, 40)
}

async function loadNotifications() {
  loading.value = true
  error.value = ''
  try {
    const role = userRole.value
    if (role === 'student') {
      await loadStudentNotifications()
    } else if (role === 'instructor') {
      await loadInstructorNotifications()
    } else if (role === 'admin') {
      await loadAdminNotifications()
    } else {
      notifications.value = []
    }
  } catch (cause) {
    console.error('Unable to load notifications.', cause)
    error.value = 'Notifications could not be loaded. Try again.'
  } finally {
    loading.value = false
  }
}

useEscapeKey(() => emit('close'))
onMounted(() => {
  void loadNotifications()
})
</script>

<template>
  <div class="notification-dropdown" :class="{ 'is-dark': isDarkTheme }">
    <section
      id="notification-panel"
      class="notification-modal"
      role="dialog"
      aria-modal="false"
      aria-labelledby="notification-title"
    >
      <header class="notification-header">
        <div class="notification-heading">
          <span class="notification-heading-icon"><Bell :size="18" /></span>
          <div>
            <h2 id="notification-title">Notifications</h2>
            <p>{{ headerSubtitle }}</p>
          </div>
        </div>
        <div class="notification-header-actions">
          <button
            class="notification-icon-btn"
            type="button"
            aria-label="Refresh notifications"
            :disabled="loading"
            @click="loadNotifications"
          >
            <RefreshCw :size="16" :class="{ 'is-spinning': loading }" />
          </button>
          <button class="notification-close" type="button" aria-label="Close notifications" @click="emit('close')">
            <X :size="18" />
          </button>
        </div>
      </header>

      <div class="notification-categories">
        <label class="notification-category-filter">
          <span>Filter by</span>
          <select v-model="activeCategory" aria-label="Notification category">
            <option
              v-for="category in categories"
              :key="category.id"
              :value="category.id"
            >
              {{ category.label }}
            </option>
          </select>
        </label>
      </div>

      <p v-if="loading" class="notification-state" role="status">Loading notifications…</p>
      <div v-else-if="error" class="notification-state notification-error" role="alert">
        <p>{{ error }}</p>
        <button type="button" @click="loadNotifications">Try again</button>
      </div>
      <div v-else-if="!visibleNotifications.length" class="notification-state">
        <Megaphone :size="24" aria-hidden="true" />
        <p>{{ emptyStateMessage }}</p>
      </div>
      <ul v-else class="notification-list">
        <li v-for="item in visibleNotifications" :key="item.id">
          <NuxtLink :to="item.to" class="notification-item" @click="emit('close')">
            <span class="notification-type-icon" :class="`type-${item.kind}`">
              <component :is="notificationIcons[item.kind]" :size="17" aria-hidden="true" />
            </span>
            <span class="notification-copy">
              <strong>{{ item.title }}</strong>
              <span>{{ item.message }}</span>
              <time v-if="item.date" :datetime="item.date">{{ dateLabel(item.date) }}</time>
            </span>
            <ChevronRight class="notification-open-icon" :size="16" aria-hidden="true" />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.notification-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 100;
  width: min(460px, calc(100vw - 24px));
}

.notification-modal {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: min(680px, calc(100dvh - 100px));
  overflow: hidden;
  border: 1px solid #e6e9f0;
  border-radius: 14px;
  background: #fff;
  color: #172033;
  box-shadow: 0 24px 70px rgba(15, 23, 42, .22);
}

.notification-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid #edf0f5;
}

.notification-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notification-heading-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #f1f4f9;
  color: #34425a;
}

.notification-header h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.notification-header p {
  margin: 4px 0 0;
  color: #7b8799;
  font-size: 11px;
}

.notification-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.notification-icon-btn,
.notification-close {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.notification-icon-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.notification-icon-btn:hover:not(:disabled),
.notification-close:hover {
  background: #f1f4f9;
  color: #172033;
}

@keyframes notification-spin {
  to {
    transform: rotate(360deg);
  }
}

.is-spinning {
  animation: notification-spin 0.8s linear infinite;
}

.notification-categories {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  border-bottom: 1px solid #edf0f5;
}

.notification-category-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #66748a;
  font-size: 11px;
}

.notification-category-filter select {
  min-width: 160px;
  padding: 7px 10px;
  border: 1px solid #e4e8ef;
  border-radius: 7px;
  background-color: #fff;
  color: #172033;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.notification-category-filter select:focus-visible {
  outline: 2px solid #8a9df0;
  outline-offset: 2px;
}

.notification-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notification-list li + li {
  border-top: 1px solid #edf0f5;
}

.notification-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 20px;
  color: inherit;
  text-decoration: none;
  transition: background-color 0.16s ease;
}

.notification-item:hover {
  background: #f8f9fc;
}

.notification-type-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 10px;
}

.type-assignment { background: #fff3d9; color: #98650b; }
.type-submission { background: #e8f0ff; color: #3c65b5; }
.type-grade { background: #e5f6f1; color: #087c68; }
.type-feedback { background: #f1eafe; color: #7651a5; }
.type-announcement { background: #fff0dc; color: #a45b08; }

.notification-copy {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 4px;
}

.notification-copy strong {
  font-size: 12px;
}

.notification-copy > span {
  color: #59677d;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.notification-copy time {
  color: #8994a5;
  font-size: 10px;
}

.notification-open-icon {
  margin-top: 2px;
  color: #a4adbb;
}

.notification-state {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin: 0;
  padding: 48px 20px;
  color: #7b8799;
  font-size: 12px;
  text-align: center;
}

.notification-state p {
  margin: 0;
}

.notification-error {
  color: #a73540;
}

.notification-error button {
  padding: 7px 12px;
  border: 1px solid #e6e9f0;
  border-radius: 7px;
  background: #fff;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.notification-dropdown.is-dark .notification-modal,
:root[data-theme="dark"] .notification-modal {
  border-color: #293244;
  background: #151b28;
  color: #e8ecf4;
  box-shadow: 0 24px 70px rgba(0, 0, 0, .45);
}

.notification-dropdown.is-dark .notification-header,
.notification-dropdown.is-dark .notification-categories,
.notification-dropdown.is-dark .notification-list li + li,
:root[data-theme="dark"] .notification-header,
:root[data-theme="dark"] .notification-categories,
:root[data-theme="dark"] .notification-list li + li {
  border-color: #293244;
}

.notification-dropdown.is-dark .notification-heading-icon,
.notification-dropdown.is-dark .notification-icon-btn:hover:not(:disabled),
.notification-dropdown.is-dark .notification-close:hover,
:root[data-theme="dark"] .notification-heading-icon,
:root[data-theme="dark"] .notification-icon-btn:hover:not(:disabled),
:root[data-theme="dark"] .notification-close:hover {
  border-color: #354056;
  background: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-category-filter,
.notification-dropdown.is-dark .notification-header p,
.notification-dropdown.is-dark .notification-icon-btn,
.notification-dropdown.is-dark .notification-close,
:root[data-theme="dark"] .notification-category-filter,
:root[data-theme="dark"] .notification-header p,
:root[data-theme="dark"] .notification-icon-btn,
:root[data-theme="dark"] .notification-close {
  color: #9aa6ba;
}

.notification-dropdown.is-dark .notification-category-filter select,
:root[data-theme="dark"] .notification-category-filter select {
  border-color: #354056;
  background-color: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-item:hover,
:root[data-theme="dark"] .notification-item:hover {
  background: #1b2332;
}

.notification-dropdown.is-dark .notification-copy > span,
:root[data-theme="dark"] .notification-copy > span {
  color: #aab4c5;
}

.notification-dropdown.is-dark .notification-copy time,
.notification-dropdown.is-dark .notification-open-icon,
:root[data-theme="dark"] .notification-copy time,
:root[data-theme="dark"] .notification-open-icon {
  color: #7d899d;
}

.notification-dropdown.is-dark .notification-state,
:root[data-theme="dark"] .notification-state {
  color: #9aa6ba;
}

.notification-dropdown.is-dark .notification-error,
:root[data-theme="dark"] .notification-error {
  color: #ff8f94;
}

.notification-dropdown.is-dark .notification-error button,
:root[data-theme="dark"] .notification-error button {
  border-color: #354056;
  background: #20293a;
  color: #e8ecf4;
}

.notification-dropdown.is-dark .notification-error button:hover,
:root[data-theme="dark"] .notification-error button:hover {
  background: #293244;
}

@media (max-width: 520px) {
  .notification-dropdown {
    top: 100%;
    right: 12px;
    width: min(460px, calc(100vw - 24px));
    max-height: calc(100dvh - 80px);
  }

  .notification-modal {
    max-height: calc(100dvh - 80px);
  }

  .notification-categories { padding: 10px 14px; }
}
</style>
