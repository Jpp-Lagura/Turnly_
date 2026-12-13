import { logActivity } from '~/utils/activity-logs'

const ROUTE_MODULES = [
  { prefix: '/admin/dashboard', module: 'Admin Dashboard', action: 'VIEW', label: 'Viewed Admin Dashboard' },
  { prefix: '/admin/users', module: 'User Management', action: 'ACCESS', label: 'Accessed User Management' },
  { prefix: '/admin/courses', module: 'Course Management', action: 'ACCESS', label: 'Accessed Course Management' },
  { prefix: '/admin/departments', module: 'Department Management', action: 'ACCESS', label: 'Accessed Departments' },
  { prefix: '/admin/reports', module: 'Reports & Analytics', action: 'ACCESS', label: 'Accessed Reports & Analytics' },
  { prefix: '/admin/transactions', module: 'Activity Logs', action: 'ACCESS', label: 'Accessed Activity Logs' },
  { prefix: '/admin/auditlogs', module: 'Audit Logs', action: 'ACCESS', label: 'Accessed Audit Logs' },
  { prefix: '/admin/settings', module: 'Settings', action: 'ACCESS', label: 'Accessed Admin Settings' },
  { prefix: '/instructor/dashboard', module: 'Instructor Dashboard', action: 'VIEW', label: 'Viewed Instructor Dashboard' },
  { prefix: '/instructor/mycourses', module: 'Courses', action: 'ACCESS', label: 'Accessed Instructor Courses' },
  { prefix: '/instructor/assignments', module: 'Assignments', action: 'ACCESS', label: 'Accessed Instructor Assignments' },
  { prefix: '/instructor/submissions', module: 'Submissions', action: 'ACCESS', label: 'Accessed Instructor Submissions' },
  { prefix: '/instructor/gradebook', module: 'GradeBook', action: 'ACCESS', label: 'Accessed Instructor GradeBook' },
  { prefix: '/instructor/calendar', module: 'Calendar', action: 'VIEW', label: 'Viewed Instructor Calendar' },
  { prefix: '/instructor/settings', module: 'Settings', action: 'ACCESS', label: 'Accessed Instructor Settings' },
  { prefix: '/student/dashboard', module: 'Student Dashboard', action: 'VIEW', label: 'Viewed Student Dashboard' },
  { prefix: '/student/courses', module: 'Courses', action: 'ACCESS', label: 'Accessed Student Courses' },
  { prefix: '/student/assignments', module: 'Assignments', action: 'ACCESS', label: 'Accessed Student Assignments' },
  { prefix: '/student/submissions', module: 'Submissions', action: 'ACCESS', label: 'Accessed Student Submissions' },
  { prefix: '/student/grades', module: 'Grades', action: 'VIEW', label: 'Viewed Student Grades' },
  { prefix: '/student/calendar', module: 'Calendar', action: 'VIEW', label: 'Viewed Student Calendar' },
  { prefix: '/student/settings', module: 'Settings', action: 'ACCESS', label: 'Accessed Student Settings' },
]

export default defineNuxtPlugin(() => {
  const router = useRouter()
  const lastVisitedAt = new Map<string, number>()

  router.afterEach((to, from) => {
    if (to.path === from.path) return

    const auth = useAuthStore()
    if (!auth.user) return

    const match = ROUTE_MODULES.find((item) => to.path.startsWith(item.prefix))
    if (!match) return

    // Throttle identical route visit logs within 20 seconds to prevent noise
    const key = `${auth.user.id}:${match.prefix}`
    const now = Date.now()
    const prev = lastVisitedAt.get(key) || 0
    if (now - prev < 20_000) return
    lastVisitedAt.set(key, now)

    void logActivity({
      user: auth.user,
      activity_type: 'NAVIGATION',
      module: match.module,
      action: match.action,
      description: match.label,
      reference_id: to.path,
    })
  })
})
