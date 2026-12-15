<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Download, Lock, RefreshCw } from 'lucide-vue-next'
import { downloadBlob, toCsv } from '~/utils/download'
import {
  buildBeforeAfterRows,
  isPasswordResetAuditEvent,
  logAudit,
  verifyAuditChain,
} from '~/utils/audit-logs'
import { PERMISSIONS, usePermissions } from '~/utils/permissions'
import { useAdminAuditLogsStore } from '~/stores/admin-audit-logs'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const route = useRoute()
const router = useRouter()
const { can } = usePermissions()
const { toast, showToast } = useToast(2600)

const canView = computed(() => can(PERMISSIONS.AUDIT_LOGS_VIEW))
const canExport = computed(() => can(PERMISSIONS.AUDIT_LOGS_EXPORT))

const SENSITIVE_CATEGORIES = new Set([
  'ACCESS_CONTROL',
  'USER_MANAGEMENT',
  'SYSTEM_SETTINGS',
  'DATA_EXPORT',
])

const COMPLETED_PASSWORD_RESET_ACTIONS = new Set([
  'PASSWORD_RESET_COMPLETED',
  'PASSWORD_CHANGED',
])

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'SUCCESS', label: 'Success' },
  { value: 'FAILURE', label: 'Failure' },
]

const DATE_OPTIONS = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
]

const store = useAdminAuditLogsStore()
const { records, loading, error } = storeToRefs(store)

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const actorFilter = ref(typeof route.query.actor === 'string' && route.query.actor ? route.query.actor : 'all')
const categoryFilter = ref(typeof route.query.category === 'string' && route.query.category ? route.query.category : 'all')
const targetTypeFilter = ref(typeof route.query.target === 'string' && route.query.target ? route.query.target : 'all')
const actionFilter = ref(typeof route.query.action === 'string' && route.query.action ? route.query.action : 'all')
const statusFilter = ref(typeof route.query.status === 'string' && route.query.status ? route.query.status : 'all')
const dateFilter = ref(typeof route.query.range === 'string' && route.query.range ? route.query.range : 'all')
const dateFrom = ref(typeof route.query.from === 'string' ? route.query.from : '')
const dateTo = ref(typeof route.query.to === 'string' ? route.query.to : '')
const passwordResetsOnly = ref(route.query.resets === '1')
const recordStatusMap = ref({})

const page = ref(1)
const pageSize = 10
const selectedEntry = ref(null)
let syncingFromRoute = false

async function loadAuditLogs() {
  if (!canView.value) {
    loading.value = false
    return
  }
  const loaded = await store.load()
  if (loaded) {
    const verification = await verifyAuditChain(records.value)
    recordStatusMap.value = verification.recordStatusMap || {}
    if (selectedEntry.value) {
      selectedEntry.value = records.value.find((r) => r.id === selectedEntry.value.id) ?? null
    }
  }
}

onMounted(() => {
  void loadAuditLogs()
})

function localDateKey(value) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isSameDay(iso) {
  const key = localDateKey(iso)
  return Boolean(key) && key === localDateKey(new Date())
}

function isWithinDays(iso, days) {
  const ts = new Date(iso).getTime()
  if (!Number.isFinite(ts)) return false
  return ts >= Date.now() - days * 86_400_000
}

function isInCustomRange(iso) {
  const ts = new Date(iso).getTime()
  if (!Number.isFinite(ts)) return false
  if (dateFrom.value) {
    const fromMs = new Date(`${dateFrom.value}T00:00:00`).getTime()
    if (Number.isFinite(fromMs) && ts < fromMs) return false
  }
  if (dateTo.value) {
    const toMs = new Date(`${dateTo.value}T23:59:59.999`).getTime()
    if (Number.isFinite(toMs) && ts > toMs) return false
  }
  return true
}

const actorOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.actor_username).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All actors' }, ...unique.map((v) => ({ value: v, label: v }))]
})

const categoryOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.event_category).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All categories' }, ...unique.map((v) => ({ value: v, label: v }))]
})

const targetTypeOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.target_type).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All target types' }, ...unique.map((v) => ({ value: v, label: v }))]
})

const actionOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.action).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All actions' }, ...unique.map((v) => ({ value: v, label: v }))]
})

const passwordResetEvents = computed(() =>
  records.value.filter((entry) => isPasswordResetAuditEvent(entry))
)

const hasActiveFilters = computed(() =>
  Boolean(search.value.trim()) ||
  actorFilter.value !== 'all' ||
  categoryFilter.value !== 'all' ||
  targetTypeFilter.value !== 'all' ||
  actionFilter.value !== 'all' ||
  statusFilter.value !== 'all' ||
  dateFilter.value !== 'all' ||
  passwordResetsOnly.value
)

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return records.value.filter((entry) => {
    if (passwordResetsOnly.value && !isPasswordResetAuditEvent(entry)) return false
    if (actorFilter.value !== 'all' && entry.actor_username !== actorFilter.value) return false
    if (categoryFilter.value !== 'all' && entry.event_category !== categoryFilter.value) return false
    if (targetTypeFilter.value !== 'all' && entry.target_type !== targetTypeFilter.value) return false
    if (actionFilter.value !== 'all' && entry.action !== actionFilter.value) return false
    if (statusFilter.value !== 'all' && entry.status !== statusFilter.value) return false
    if (dateFilter.value === 'today' && !isSameDay(entry.timestamp)) return false
    if (dateFilter.value === '7d' && !isWithinDays(entry.timestamp, 7)) return false
    if (dateFilter.value === '30d' && !isWithinDays(entry.timestamp, 30)) return false
    if (dateFilter.value === 'custom' && !isInCustomRange(entry.timestamp)) return false
    if (!q) return true
    const accountEmail = String(entry.new_values?.accountEmail || '').toLowerCase()
    return (
      entry.id.toLowerCase().includes(q) ||
      entry.event_id.toLowerCase().includes(q) ||
      String(entry.correlation_id || '').toLowerCase().includes(q) ||
      entry.actor_username.toLowerCase().includes(q) ||
      accountEmail.includes(q) ||
      String(entry.actor_id || '').toLowerCase().includes(q) ||
      entry.actor_role.toLowerCase().includes(q) ||
      entry.event_category.toLowerCase().includes(q) ||
      entry.action.toLowerCase().includes(q) ||
      entry.target_type.toLowerCase().includes(q) ||
      String(entry.target_id || '').toLowerCase().includes(q) ||
      entry.status.toLowerCase().includes(q)
    )
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const currentPage = computed(() => Math.min(page.value, pageCount.value))
const paged = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filtered.value.slice(start, start + pageSize)
})
const showingStart = computed(() => (filtered.value.length ? (currentPage.value - 1) * pageSize + 1 : 0))
const showingEnd = computed(() => Math.min(currentPage.value * pageSize, filtered.value.length))

const summaryCards = computed(() => {
  const list = records.value
  const total = list.length
  const successCount = list.filter((e) => e.status === 'SUCCESS').length
  const failedCount = list.filter((e) => e.status === 'FAILURE').length
  const sensitiveCount = list.filter(
    (e) => SENSITIVE_CATEGORIES.has(e.event_category) || isPasswordResetAuditEvent(e)
  ).length
  const completedResets = list.filter(
    (e) => e.status === 'SUCCESS' && COMPLETED_PASSWORD_RESET_ACTIONS.has(e.action)
  )
  const latestReset = completedResets[0] || null
  const todayCount = list.filter((e) => isSameDay(e.timestamp)).length
  const successPct = total ? Math.round((successCount / total) * 100) : 0

  let resetNote = 'No password resets recorded'
  if (latestReset) {
    resetNote = `Latest: ${latestReset.actor_username}`
  } else if (passwordResetEvents.value.length > 0) {
    resetNote = `${passwordResetEvents.value.length} reset event${passwordResetEvents.value.length === 1 ? '' : 's'} logged`
  }

  return [
    {
      label: 'Total Audit Events',
      value: total.toLocaleString(),
      note: `${todayCount} recorded today`,
      tone: 'neutral',
      icon: 'total',
    },
    {
      label: 'Successful Events',
      value: successCount.toLocaleString(),
      note: `${successPct}% of recorded events`,
      tone: 'success',
      icon: 'success',
    },
    {
      label: 'Failed Events',
      value: failedCount.toLocaleString(),
      note: failedCount ? 'Requires security review' : 'No failed security events',
      tone: 'danger',
      icon: 'failure',
    },
    {
      label: 'Sensitive Changes',
      value: sensitiveCount.toLocaleString(),
      note: 'Access, users, settings, exports',
      tone: 'amber',
      icon: 'sensitive',
    },
    {
      label: 'Password Resets',
      value: completedResets.length.toLocaleString(),
      note: resetNote,
      tone: 'indigo',
      icon: 'password',
      wide: true,
      filterKey: 'password-resets',
      active: passwordResetsOnly.value,
    },
  ]
})

function handleSelectCard(card) {
  if (card?.filterKey === 'password-resets') {
    passwordResetsOnly.value = !passwordResetsOnly.value
  }
}

const relatedTargetEvents = computed(() => {
  if (!selectedEntry.value) return []
  const targetId = selectedEntry.value.target_id
  const targetType = selectedEntry.value.target_type
  if (!targetId) return [selectedEntry.value]
  return records.value
    .filter((r) => r.target_id === targetId && r.target_type === targetType)
    .slice(0, 8)
})

function buildQueryFromState() {
  const query = {}
  const q = search.value.trim()
  if (q) query.q = q
  if (actorFilter.value !== 'all') query.actor = actorFilter.value
  if (categoryFilter.value !== 'all') query.category = categoryFilter.value
  if (targetTypeFilter.value !== 'all') query.target = targetTypeFilter.value
  if (actionFilter.value !== 'all') query.action = actionFilter.value
  if (statusFilter.value !== 'all') query.status = statusFilter.value
  if (dateFilter.value !== 'all') query.range = dateFilter.value
  if (dateFilter.value === 'custom' && dateFrom.value) query.from = dateFrom.value
  if (dateFilter.value === 'custom' && dateTo.value) query.to = dateTo.value
  if (passwordResetsOnly.value) query.resets = '1'
  return query
}

watch(
  [search, actorFilter, categoryFilter, targetTypeFilter, actionFilter, statusFilter, dateFilter, dateFrom, dateTo, passwordResetsOnly],
  () => {
    page.value = 1
    if (syncingFromRoute) return
    const nextQuery = buildQueryFromState()
    const currentQuery = {
      ...(typeof route.query.q === 'string' && route.query.q ? { q: route.query.q } : {}),
      ...(typeof route.query.actor === 'string' && route.query.actor ? { actor: route.query.actor } : {}),
      ...(typeof route.query.category === 'string' && route.query.category ? { category: route.query.category } : {}),
      ...(typeof route.query.target === 'string' && route.query.target ? { target: route.query.target } : {}),
      ...(typeof route.query.action === 'string' && route.query.action ? { action: route.query.action } : {}),
      ...(typeof route.query.status === 'string' && route.query.status ? { status: route.query.status } : {}),
      ...(typeof route.query.range === 'string' && route.query.range ? { range: route.query.range } : {}),
      ...(typeof route.query.from === 'string' && route.query.from ? { from: route.query.from } : {}),
      ...(typeof route.query.to === 'string' && route.query.to ? { to: route.query.to } : {}),
      ...(route.query.resets === '1' ? { resets: '1' } : {}),
    }
    if (JSON.stringify(nextQuery) !== JSON.stringify(currentQuery)) {
      router.replace({ query: nextQuery })
    }
  }
)

watch(
  () => route.query,
  (q) => {
    syncingFromRoute = true
    search.value = typeof q.q === 'string' ? q.q : ''
    actorFilter.value = typeof q.actor === 'string' && q.actor ? q.actor : 'all'
    categoryFilter.value = typeof q.category === 'string' && q.category ? q.category : 'all'
    targetTypeFilter.value = typeof q.target === 'string' && q.target ? q.target : 'all'
    actionFilter.value = typeof q.action === 'string' && q.action ? q.action : 'all'
    statusFilter.value = typeof q.status === 'string' && q.status ? q.status : 'all'
    dateFilter.value = typeof q.range === 'string' && q.range ? q.range : 'all'
    dateFrom.value = typeof q.from === 'string' ? q.from : ''
    dateTo.value = typeof q.to === 'string' ? q.to : ''
    passwordResetsOnly.value = q.resets === '1'
    page.value = 1
    syncingFromRoute = false
  }
)

function resetFilters() {
  search.value = ''
  actorFilter.value = 'all'
  categoryFilter.value = 'all'
  targetTypeFilter.value = 'all'
  actionFilter.value = 'all'
  statusFilter.value = 'all'
  dateFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
  passwordResetsOnly.value = false
  page.value = 1
  router.replace({ query: {} })
}

function formatDateTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '—')
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatTimeOnly(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '—')
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
}

function formatRelative(iso) {
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return ''
  const diffMin = Math.round((Date.now() - ts) / 60_000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.round(diffHr / 24)
  return `${diffDay}d ago`
}

function statusClass(status) {
  return String(status || '').toUpperCase() === 'FAILURE' ? 'is-failed' : 'is-success'
}

function roleClass(role) {
  const r = String(role || '').toLowerCase()
  if (r === 'instructor') return 'is-instructor'
  if (r === 'admin') return 'is-admin'
  if (r === 'unauthenticated' || r === 'guest') return 'is-guest'
  return ''
}

function summarizeDiff(entry) {
  const rows = buildBeforeAfterRows(entry.old_values, entry.new_values)
  if (!rows.length) return 'No field changes captured'
  const preview = rows
    .slice(0, 2)
    .map((r) => (r.changeType === 'modified' ? `${r.field}: ${r.before} → ${r.after}` : `${r.field}: ${r.changeType === 'removed' ? r.before : r.after}`))
    .join(' · ')
  return rows.length > 2 ? `${preview} (+${rows.length - 2} more)` : preview
}

function exportCsv() {
  if (!canExport.value || !filtered.value.length) return
  const headers = [
    'ID',
    'Event ID',
    'Timestamp',
    'Actor ID',
    'Actor Username',
    'Actor Role',
    'Event Category',
    'Action',
    'Target Type',
    'Target ID',
    'Old Values',
    'New Values',
    'Status',
    'IP Address',
    'Correlation ID',
    'Previous Hash',
    'Integrity Hash',
  ]
  const rows = filtered.value.map((e) => [
    e.id,
    e.event_id,
    e.timestamp,
    e.actor_id || '',
    e.actor_username,
    e.actor_role,
    e.event_category,
    e.action,
    e.target_type,
    e.target_id || '',
    e.old_values ? JSON.stringify(e.old_values) : '',
    e.new_values ? JSON.stringify(e.new_values) : '',
    e.status,
    e.ip_address || '',
    e.correlation_id || '',
    e.previous_hash || '',
    e.integrity_hash || '',
  ])
  const filename = 'turnly-audit-logs.csv'
  downloadBlob(toCsv([headers, ...rows]), filename, 'text/csv;charset=utf-8')
  showToast(`Exported ${filtered.value.length} audit record${filtered.value.length === 1 ? '' : 's'}`)

  void logAudit({
    event_category: 'DATA_EXPORT',
    action: 'DATA_EXPORTED',
    target_type: 'AUDIT_LOG',
    target_id: filename,
    old_values: null,
    new_values: { filename, rowCount: filtered.value.length },
    status: 'SUCCESS',
  }).then(() => loadAuditLogs())
}

useEscapeKey(() => {
  selectedEntry.value = null
})
</script>

<template>
  <div class="admin-audit">
    <header class="al-heading">
      <div>
        <h1>Audit Logs</h1>
        <p>Inspect sensitive record modifications, access control updates, and security events from the independent <code>audit_logs</code> collection.</p>
      </div>
      <div v-if="canView" class="al-heading-actions">
        <button
          type="button"
          class="al-refresh-btn"
          :disabled="loading"
          @click="loadAuditLogs"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading }" />
          Refresh
        </button>
        <button
          v-if="canExport"
          type="button"
          class="al-export-btn"
          :disabled="loading || !filtered.length"
          @click="exportCsv"
        >
          <Download :size="15" />
          Export CSV
        </button>
      </div>
    </header>

    <section v-if="!canView" class="al-card al-restricted" role="alert">
      <Lock :size="24" />
      <h2>Restricted Access</h2>
      <p>Your current role does not include the <code>audit_logs.view</code> permission.</p>
    </section>

    <template v-else>
      <AdminAuditStatsGrid
        :cards="summaryCards"
        :loading="loading"
        @select-card="handleSelectCard"
      />

      <AdminAuditTableCard
        v-model:search="search"
        v-model:actor-filter="actorFilter"
        v-model:category-filter="categoryFilter"
        v-model:target-type-filter="targetTypeFilter"
        v-model:action-filter="actionFilter"
        v-model:status-filter="statusFilter"
        v-model:date-filter="dateFilter"
        v-model:date-from="dateFrom"
        v-model:date-to="dateTo"
        v-model:password-resets-only="passwordResetsOnly"
        v-model:page="page"
        :password-reset-count="passwordResetEvents.length"
        :actor-options="actorOptions"
        :category-options="categoryOptions"
        :target-type-options="targetTypeOptions"
        :action-options="actionOptions"
        :status-options="STATUS_OPTIONS"
        :date-options="DATE_OPTIONS"
        :has-active-filters="hasActiveFilters"
        :loading="loading"
        :error="error"
        :total-records="records.length"
        :filtered-count="filtered.length"
        :paged="paged"
        :current-page="currentPage"
        :page-count="pageCount"
        :showing-start="showingStart"
        :showing-end="showingEnd"
        :record-status-map="recordStatusMap"
        :format-date-time="formatDateTime"
        :format-relative="formatRelative"
        :status-class="statusClass"
        :role-class="roleClass"
        :summarize-diff="summarizeDiff"
        @reset="resetFilters"
        @retry="loadAuditLogs"
        @select="selectedEntry = $event"
      />

      <footer class="al-page-foot">
        Turnly · Administration · Audit Logs (<code>audit_logs</code> JSON collection) · Separate recordkeeping module; client-side checks do not replace server-side security.
      </footer>

      <LazyAdminAuditDetailDrawer
        :entry="selectedEntry"
        :related-events="relatedTargetEvents"
        :integrity-status="selectedEntry ? recordStatusMap[selectedEntry.id] || null : null"
        :format-date-time="formatDateTime"
        :format-time-only="formatTimeOnly"
        :status-class="statusClass"
        @close="selectedEntry = null"
        @select-related="selectedEntry = $event"
      />
    </template>

    <Transition name="turnly-toast">
      <div v-if="toast" class="al-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-audit.css"></style>
