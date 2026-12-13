<script setup>
import { AlertCircle, RefreshCw } from 'lucide-vue-next'
import { useStudentDashboardStore } from '~/stores/student-dashboard'

definePageMeta({ middleware: 'auth', role: 'student' })

const auth = useAuthStore()
const dash = useStudentDashboardStore()
const submissionFlow = useStudentSubmissionFlow()
const loadError = ref('')
const retrying = ref(false)

async function initDashboard(force = false) {
  loadError.value = ''
  if (force) retrying.value = true
  try {
    await dash.fetchAll(force)
  } catch (err) {
    loadError.value = err?.message || 'Unable to load your coursework right now. Check your connection and try again.'
  } finally {
    retrying.value = false
  }
}

await initDashboard(true)

const {
  rows, pending, submitted, graded, completed,
  courseCount, averageGrade, progress, overdueCount, dueSoonCount,
  tabs, filtered, recentFeedback
} = storeToRefs(dash)

const TERM = dash.semester

const today = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
})

const subtitle = computed(() =>
  pending.value.length
    ? `Let's make progress. You have ${pending.value.length} assignment${pending.value.length === 1 ? '' : 's'} to submit.`
    : "You're all caught up. Nothing is waiting for you."
)

const pendingSub = computed(() => {
  const parts = []
  if (overdueCount.value) parts.push(`${overdueCount.value} overdue`)
  if (dueSoonCount.value) parts.push(`${dueSoonCount.value} due soon`)
  return parts.join(' · ') || 'Nothing urgent'
})

const selected = ref(null)
</script>

<template>
  <div class="page-wrap">
    <div class="main">
      <!-- WELCOME -->
      <div class="welcome-row">
        <div>
          <h1>Welcome back, {{ auth.user?.name || 'Student' }}!</h1>
          <p>{{ subtitle }}</p>
        </div>
        <div class="today-date">{{ today }}</div>
      </div>

      <div v-if="loadError" class="dash-error-banner" role="alert">
        <div class="dash-error-copy">
          <AlertCircle :size="16" aria-hidden="true" />
          <span>{{ loadError }}</span>
        </div>
        <button type="button" class="btn-view" :disabled="retrying" @click="initDashboard(true)">
          <RefreshCw :size="14" :class="{ 'is-spinning': retrying }" />
          {{ retrying ? 'Retrying...' : 'Retry' }}
        </button>
      </div>

      <!-- STATS -->
      <StudentDashboardStatsGrid
        :total-count="rows.length"
        :course-count="courseCount"
        :pending-count="pending.length"
        :pending-sub="pendingSub"
        :submitted-count="submitted.length"
        :graded-count="graded.length"
        :average-grade="averageGrade"
      />

      <!-- CONTENT GRID -->
      <div class="content-grid">
        <!-- LEFT COLUMN -->
        <div class="col-left">
          <StudentDashboardDeadlines :pending="pending" />

          <StudentDashboardAssignmentsTable
            v-model:active-tab="dash.activeTab"
            :tabs="tabs"
            :filtered="filtered"
            :total-rows="rows.length"
            :course-count="courseCount"
            :term="TERM"
            @submit="submissionFlow.openSubmission($event)"
            @view="selected = $event"
          />
        </div>

        <!-- RIGHT COLUMN -->
        <div class="col-right">
          <StudentDashboardCalendar :pending="pending" />
          <StudentDashboardFeedback :items="recentFeedback" />
          <StudentDashboardProgress
            :progress="progress"
            :completed-count="completed.length"
            :pending-count="pending.length"
          />
        </div>
      </div>
    </div>

    <StudentSubmissionFlowHost :flow="submissionFlow" />

    <LazyStudentDashboardDetailModal
      :assignment="selected"
      @close="selected = null"
    />
  </div>
</template>

<style src="~/assets/css/student-dashboard.css"></style>
<style scoped>
.dash-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--color-danger, #b42318);
  background: var(--color-danger-soft, #fee2e2);
  color: var(--color-danger, #b42318);
  font-size: 13px;
}
.dash-error-copy {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
