<script setup>
import { computed } from 'vue'

const route = useRoute()

const ROUTE_TITLES = [
  ['/admin/auditlogs', 'Audit Logs'],
  ['/admin/transactions', 'Activity Logs'],
  ['/admin/reports', 'Reports & Analytics'],
  ['/admin/courses', 'Course Management'],
  ['/admin/departments', 'Departments'],
  ['/admin/users', 'User Management'],
  ['/admin/settings', 'Admin Settings'],
  ['/admin/dashboard', 'Admin Dashboard'],
  ['/instructor/gradebook', 'GradeBook'],
  ['/instructor/submissions', 'Submissions Review'],
  ['/instructor/assignments', 'Instructor Assignments'],
  ['/instructor/mycourses', 'Instructor Courses'],
  ['/instructor/calendar', 'Instructor Calendar'],
  ['/instructor/settings', 'Instructor Settings'],
  ['/instructor/dashboard', 'Instructor Dashboard'],
  ['/student/grades', 'Grades'],
  ['/student/submissions', 'My Submissions'],
  ['/student/assignments', 'Assignments'],
  ['/student/courses/', 'Course Details'],
  ['/student/courses', 'My Courses'],
  ['/student/calendar', 'Calendar'],
  ['/student/settings', 'Settings'],
  ['/student/dashboard', 'Student Dashboard'],
  ['/auth', 'Sign in'],
]

const pageTitle = computed(() => {
  if (route.path === '/') return 'Submit, Track, and Grade Assignments'
  if (route.path === '/auth' && route.query.mode === 'signup') return 'Create Account'
  const match = ROUTE_TITLES.find(([prefix]) => route.path.startsWith(prefix))
  return match ? match[1] : 'Workspace'
})

useSeoMeta({
  title: () => pageTitle.value,
})
</script>

<template>
  <div class="min-h-screen antialiased">
    <NuxtLoadingIndicator color="#4f46e5" :height="3" />
    <NuxtLayout>
      <NuxtPage :transition="{ name: 'turnly-page', mode: 'out-in' }" />
    </NuxtLayout>
  </div>
</template>
