<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { AlertCircle, ChevronDown, Download, RefreshCw } from 'lucide-vue-next'
import { useAdminReportsStore } from '~/stores/admin-reports'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const { toast, showToast } = useToast(2400)
const store = useAdminReportsStore()
const {
  termFilter,
  rangeFilter,
  chartPeriod,
  activeTab,
  loading,
  refreshing,
  error,
  rangeOptions: RANGE_OPTIONS,
  periodOptions: PERIOD_OPTIONS,
  termOptions,
  kpiCards,
  dualTrendSeries,
  submissionBreakdown,
  outcomeMastery,
  transactionMix,
  courseRows,
  userRows,
  auditRows,
} = storeToRefs(store)

async function loadReports(withAnim = false) {
  const loaded = await store.load(withAnim)
  if (withAnim && loaded) showToast('Analytics refreshed')
}

function exportReport(targetTab = activeTab.value) {
  const result = store.exportReport(targetTab)
  showToast(result.message)
}

onMounted(() => { void loadReports() })
</script>

<template>
  <div class="admin-reports">
    <header class="rep-head">
      <div>
        <h1>Reports &amp; Analytics</h1>
        <p>Submission outcomes, course performance, rubric mastery, and exportable platform audit reports.</p>
      </div>

      <div class="rep-controls rep-head-controls">
        <label class="rep-select">
          <select v-model="termFilter" aria-label="Filter by academic term">
            <option v-for="opt in termOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="rep-select">
          <select v-model="rangeFilter" aria-label="Filter by date range">
            <option v-for="opt in RANGE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <button
          type="button"
          class="rep-refresh-btn"
          :disabled="loading || refreshing"
          @click="loadReports(true)"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading || refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>

        <button
          type="button"
          class="rep-export-btn"
          :disabled="loading"
          @click="exportReport(activeTab)"
        >
          <Download :size="14" />
          Export CSV
        </button>
      </div>
    </header>

    <div v-if="error" class="rep-error" role="alert">
      <div class="rep-error-msg">
        <AlertCircle :size="16" />
        <span>{{ error }}</span>
      </div>
      <button type="button" class="rep-retry-btn" @click="loadReports(true)">
        <RefreshCw :size="13" />
        Retry
      </button>
    </div>

    <div class="rep-stack" :class="{ 'is-refreshing': refreshing }">
      <AdminReportsKpiGrid :cards="kpiCards" :loading="loading" />

      <div class="rep-trend-row">
        <AdminReportsTrendPanel
          v-model:period="chartPeriod"
          :series="dualTrendSeries"
          :periods="PERIOD_OPTIONS"
        />

        <AdminReportsActivityMixPanel :transaction-mix="transactionMix" />
      </div>

      <AdminReportsBreakdownPanel
        :submission-breakdown="submissionBreakdown"
        :outcome-mastery="outcomeMastery"
      />

      <AdminReportsTableCard
        v-model:active-tab="activeTab"
        :course-rows="courseRows"
        :user-rows="userRows"
        :audit-rows="auditRows"
        :loading="loading"
        @export="exportReport"
      />
    </div>

    <footer class="rep-footer">
      Turnly · Administration · Reports &amp; Analytics
    </footer>

    <Transition name="turnly-toast">
      <div v-if="toast" class="rep-toast" role="status">
        {{ toast }}
      </div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-reports.css"></style>
