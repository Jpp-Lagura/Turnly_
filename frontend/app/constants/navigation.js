export const STUDENT_NAV_ITEMS = [
  { to: '/student/dashboard', label: 'Dashboard', icon: 'LayoutGrid', exact: true },
  { to: '/student/courses', label: 'My Courses', icon: 'BookOpen', exact: false },
  { to: '/student/assignments', label: 'Assignments', icon: 'ClipboardList', exact: false },
  { to: '/student/submissions', label: 'Submissions', icon: 'FolderCheck', exact: false },
  { to: '/student/calendar', label: 'Calendar', icon: 'Calendar', exact: false },
  { to: '/student/grades', label: 'Grades', icon: 'GraduationCap', exact: false },
  { to: '/student/settings', label: 'Settings', icon: 'Settings', exact: false }
]

export const INSTRUCTOR_NAV_ITEMS = [
  { to: '/instructor/dashboard', label: 'Dashboard', icon: 'LayoutGrid', exact: true },
  { to: '/instructor/mycourses', label: 'My Courses', icon: 'BookOpen', exact: false },
  { to: '/instructor/assignments', label: 'Assignments', icon: 'ClipboardList', exact: false },
  { to: '/instructor/submissions', label: 'Submissions', icon: 'FolderCheck', exact: false },
  { to: '/instructor/calendar', label: 'Calendar', icon: 'Calendar', exact: false },
  { to: '/instructor/gradebook', label: 'GradeBook', icon: 'GraduationCap', exact: false },
  { to: '/instructor/settings', label: 'Settings', icon: 'Settings', exact: false }
]

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: 'LayoutGrid', exact: true },
  { to: '/admin/users', label: 'User Management', icon: 'Users', exact: false },
  { to: '/admin/courses', label: 'Course Management', icon: 'BookOpen', exact: false },
  { to: '/admin/departments', label: 'Department', icon: 'Infrastructure', exact: false },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: 'BarChart3', exact: false },
  { to: '/admin/transactions', label: 'Activity Logs', icon: 'Activity', exact: false, permission: 'activity_logs.view' },
  { to: '/admin/auditlogs', label: 'Audit Logs', icon: 'ShieldCheck', exact: false, permission: 'audit_logs.view' },
  { to: '/admin/settings', label: 'Settings', icon: 'Settings', exact: false }
]
