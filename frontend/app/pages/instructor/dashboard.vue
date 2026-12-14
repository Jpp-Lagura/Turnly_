<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { AlertCircle, Plus, RefreshCw } from 'lucide-vue-next'
import { useInstructorDashboardStore } from '@/stores/instructor-dashboard'
import '@/assets/css/instructor-dashboard.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorDashboardStore()
const loadError = ref('')
const retrying = ref(false)

async function initDashboard(force = false) {
  loadError.value = ''
  if (force) retrying.value = true
  try {
    await store.load(force)
  } catch (err) {
    loadError.value = err?.message || 'Unable to load instructor workspace data. Please try again.'
  } finally {
    retrying.value = false
  }
}

await initDashboard(true)

const {
  user, today, course, overviewLabel, stats, assignments,
  pending, selected, selectedId, position, toReviewCount, reviewMeta, draft,
  monthLabel, activeCalendarYear, activeCalendarMonth, calendarCells, calendarDeadlines, footer, toast
} = storeToRefs(store)

const pdfOpen = ref(false)

const timeGreeting = computed(() => {
  const hr = new Date().getHours()
  if (hr < 12) return 'Good morning'
  if (hr < 18) return 'Good afternoon'
  return 'Good evening'
})

useEscapeKey(() => {
  pdfOpen.value = false
})

const pct = (a) => `${a.total ? Math.round((a.submitted / a.total) * 100) : 0}%`
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>{{ timeGreeting }}, {{ user.greetingName }}!</h1>
        <p>{{ today.label }} · {{ toReviewCount }} {{ toReviewCount === 1 ? 'submission needs' : 'submissions need' }} your feedback.</p>
      </div>
      <NuxtLink to="/instructor/assignments?create=1" class="tl-btn tl-btn-dark" style="text-decoration: none;"><Plus :size="14" /> Create Assignment</NuxtLink>
    </section>

    <div v-if="loadError" class="tl-error-banner" role="alert">
      <div class="tl-error-copy">
        <AlertCircle :size="16" aria-hidden="true" />
        <span>{{ loadError }}</span>
      </div>
      <button type="button" class="tl-btn" :disabled="retrying" @click="initDashboard(true)">
        <RefreshCw :size="14" :class="{ 'is-spinning': retrying }" />
        {{ retrying ? 'Retrying...' : 'Retry' }}
      </button>
    </div>

    <InstructorCourseBanner :course="course" section-class="tl-course" @manage="navigateTo('/instructor/mycourses')" />

    <div class="tl-section-label">{{ overviewLabel }}</div>
    <InstructorStatsGrid :stats="stats" />

    <div class="tl-columns">
      <!-- Left -->
      <div class="tl-col">
        <section class="tl-card tl-panel">
          <div class="tl-panel-head"><h2>Your Assignments</h2><span>{{ assignments.length }} published</span></div>
          <p v-if="!assignments.length" class="tl-sub">No published assignments yet. Create one to begin collecting submissions.</p>
          <article v-for="a in assignments" :key="a.id" class="tl-assign">
            <div class="tl-assign-top">
              <b>{{ a.title }}</b>
              <span class="tl-pill tl-pill-green"><span class="tl-dot" /> {{ a.status }}</span>
            </div>
            <div class="tl-due">Due {{ a.due }}</div>
            <div class="tl-progress-row"><span>{{ a.submitted }} / {{ a.total }} submitted</span><span>{{ a.graded }} graded</span></div>
            <div class="tl-bar"><i :style="{ width: pct(a) }" /></div>
          </article>
        </section>

        <section class="tl-card tl-panel">
          <div class="tl-panel-head"><h2>Submissions to Review</h2><span class="tl-pill tl-pill-dark">{{ toReviewCount }} new</span></div>
          <p class="tl-sub">{{ pending.length ? reviewMeta.listSubtitle : 'All submitted work has been reviewed.' }}</p>
          <div class="tl-rows">
            <article v-for="s in pending" :key="s.id" class="tl-row" :class="{ 'tl-selected': s.id === selectedId }">
              <span class="tl-avatar">{{ s.initials }}</span>
              <div class="tl-row-info"><b>{{ s.name }}</b><small>{{ s.short }} · {{ s.format }}</small></div>
              <span class="tl-pill tl-pill-amber"><span class="tl-dot" /> Needs review</span>
              <button v-if="s.id === selectedId" type="button" class="tl-btn tl-btn-dark" aria-pressed="true">Reviewing</button>
              <button v-else type="button" class="tl-btn" @click="store.select(s.id)">Review</button>
            </article>
          </div>
        </section>
      </div>

      <!-- Right -->
      <div class="tl-col">
        <InstructorDashboardReviewPanel
          v-if="selected"
          :selected="selected"
          :position="position"
          :to-review-count="toReviewCount"
          :review-meta="reviewMeta"
          :draft="draft"
          @update-draft="store.setDraft"
          @publish="store.publishGrade()"
          @save-draft="store.saveDraft()"
          @open-pdf="pdfOpen = true"
        />

        <InstructorDashboardCalendarCard
          :month-label="monthLabel"
          :today="today"
          :active-year="activeCalendarYear"
          :active-month="activeCalendarMonth"
          :calendar-cells="calendarCells"
          :deadlines="calendarDeadlines"
          @prev="store.prevCalendarMonth()"
          @next="store.nextCalendarMonth()"
        />
      </div>
    </div>

    <footer class="tl-footer">{{ footer }}</footer>

    <LazyCommonPdfViewerModal
      :open="pdfOpen"
      :assignment-id="selected?.assignmentId"
      :submission-id="selected?.submissionId ?? selected?.id"
      :file-path="selected?.filePath"
      :file-name="selected?.file"
      :student-name="selected?.name"
      :title="reviewMeta.assignment"
      :course-code="reviewMeta.course"
      :submitted-at="selected?.submittedAt"
      :size="selected?.size"
      :pages="selected?.pages"
      :note="selected?.note"
      @close="pdfOpen = false"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.tl-error-banner {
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
.tl-error-copy {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
