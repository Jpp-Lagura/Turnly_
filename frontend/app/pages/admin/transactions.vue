<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Archive, Download, Lock, RefreshCw, ShieldCheck } from 'lucide-vue-next'
import { downloadBlob, toCsv } from '~/utils/download'
import {
  logActivity,
} from '~/utils/activity-logs'
import { PERMISSIONS, usePermissions } from '~/utils/permissions'
import { useAdminActivityLogsStore } from '~/stores/admin-activity-logs'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const route = useRoute()
const router = useRouter()
const { can } = usePermissions()
const { toast, showToast } = useToast(2600)

const canView = computed(() => can(PERMISSIONS.ACTIVITY_LOGS_VIEW))
const canExport = computed(() => can(PERMISSIONS.ACTIVITY_LOGS_EXPORT))
const canManageRetention = computed(() => can(PERMISSIONS.ACTIVITY_LOGS_MANAGE_RETENTION))

const ROLE_OPTIONS = [
  { value: 'all', label: 'All roles' },
  { value: 'Admin', label: 'Admin' },
  { value: 'Instructor', label: 'Instructor' },
  { value: 'Student', label: 'Student' },
  { value: 'System', label: 'System' },
]

const DATE_OPTIONS = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
]

const store = useAdminActivityLogsStore()
const { records, loading, error, busyRetention, lastRefreshedAt, retentionPolicy } = storeToRefs(store)

const viewScope = ref('active') // 'active' | 'archived'
const viewMode = ref(route.query.view === 'timeline' ? 'timeline' : 'table') // 'table' | 'timeline'
const sortOrder = ref(route.query.sort === 'asc' ? 'asc' : 'desc') // 'desc' | 'asc'

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const userFilter = ref(typeof route.query.user === 'string' && route.query.user ? route.query.user : 'all')
const roleFilter = ref(typeof route.query.role === 'string' && route.query.role ? route.query.role : 'all')
const moduleFilter = ref(typeof route.query.module === 'string' && route.query.module ? route.query.module : 'all')
const actionFilter = ref(typeof route.query.action === 'string' && route.query.action ? route.query.action : 'all')
const dateFilter = ref(typeof route.query.range === 'string' && route.query.range ? route.query.range : 'all')
const dateFrom = ref(typeof route.query.from === 'string' ? route.query.from : '')
const dateTo = ref(typeof route.query.to === 'string' ? route.query.to : '')

const page = ref(1)
const pageSize = ref(10)
const selectedActivity = ref(null)
const retentionModalOpen = ref(false)
let syncingFromRoute = false

async function loadActivityLogs({ runAutoArchive = false, manual = false } = {}) {
  if (!canView.value) {
    loading.value = false
    return
  }
  const result = await store.load({
    runAutoArchive,
    autoArchiveAllowed: canManageRetention.value,
  })
  if (result.ok) {
    if (selectedActivity.value) {
      selectedActivity.value = records.value.find((r) => r.id === selectedActivity.value.id) ?? null
    }
    if (result.archivedCount) {
      showToast(`Auto-archived ${result.archivedCount} older activity record${result.archivedCount === 1 ? '' : 's'}`)
    }
    if (manual) {
      showToast('Activity logs refreshed')
    }
  }
}

onMounted(() => {
  store.loadRetentionPolicy()
  void loadActivityLogs({ runAutoArchive: true })
})

function localDateKey(value) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isSameDay(iso, refDate = new Date()) {
  const key = localDateKey(iso)
  return Boolean(key) && key === localDateKey(refDate)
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

const activeRecords = computed(() => records.value.filter((r) => !r.archived))
const archivedRecords = computed(() => records.value.filter((r) => r.archived))
const scopedRecords = computed(() => (viewScope.value === 'archived' ? archivedRecords.value : activeRecords.value))

const eligibleForArchiveCount = computed(() => {
  const cutoffMs = Date.now() - retentionPolicy.value.retentionDays * 86_400_000
  return activeRecords.value.filter((r) => {
    const ts = new Date(r.timestamp).getTime()
    return Number.isFinite(ts) && ts < cutoffMs
  }).length
})

const userOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.username).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All users' }, ...unique.map((u) => ({ value: u, label: u }))]
})

const moduleOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.module).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All modules' }, ...unique.map((m) => ({ value: m, label: m }))]
})

const actionOptions = computed(() => {
  const unique = [...new Set(records.value.map((r) => r.action).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return [{ value: 'all', label: 'All actions' }, ...unique.map((a) => ({ value: a, label: a }))]
})

const selectedDayKey = computed(() =>
  dateFilter.value === 'custom' && dateFrom.value && dateFrom.value === dateTo.value ? dateFrom.value : ''
)

const hasActiveFilters = computed(() =>
  Boolean(search.value.trim()) ||
  userFilter.value !== 'all' ||
  roleFilter.value !== 'all' ||
  moduleFilter.value !== 'all' ||
  actionFilter.value !== 'all' ||
  dateFilter.value !== 'all'
)

const activeFilterChips = computed(() => {
  const chips = []
  if (search.value.trim()) {
    chips.push({ key: 'search', category: 'Search', value: `“${search.value.trim()}”` })
  }
  if (userFilter.value !== 'all') {
    chips.push({ key: 'user', category: 'User', value: userFilter.value })
  }
  if (roleFilter.value !== 'all') {
    chips.push({ key: 'role', category: 'Role', value: roleFilter.value })
  }
  if (moduleFilter.value !== 'all') {
    chips.push({ key: 'module', category: 'Module', value: moduleFilter.value })
  }
  if (actionFilter.value !== 'all') {
    chips.push({ key: 'action', category: 'Action', value: actionFilter.value })
  }
  if (dateFilter.value !== 'all') {
    let label = DATE_OPTIONS.find((d) => d.value === dateFilter.value)?.label || dateFilter.value
    if (dateFilter.value === 'custom') {
      if (dateFrom.value && dateFrom.value === dateTo.value) {
        label = dateFrom.value
      } else if (dateFrom.value || dateTo.value) {
        label = `${dateFrom.value || '…'} → ${dateTo.value || '…'}`
      }
    }
    chips.push({ key: 'date', category: 'Date', value: label })
  }
  return chips
})

function handleRemoveChip(key) {
  if (key === 'search') search.value = ''
  else if (key === 'user') userFilter.value = 'all'
  else if (key === 'role') roleFilter.value = 'all'
  else if (key === 'module') moduleFilter.value = 'all'
  else if (key === 'action') actionFilter.value = 'all'
  else if (key === 'date') {
    dateFilter.value = 'all'
    dateFrom.value = ''
    dateTo.value = ''
  }
}

function handleFilterDay(dayKey) {
  if (!dayKey) {
    dateFilter.value = 'all'
    dateFrom.value = ''
    dateTo.value = ''
    return
  }
  viewScope.value = 'active'
  dateFilter.value = 'custom'
  dateFrom.value = dayKey
  dateTo.value = dayKey
}

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = scopedRecords.value.filter((item) => {
    if (userFilter.value !== 'all' && item.username !== userFilter.value) return false
    if (roleFilter.value !== 'all' && item.user_role.toLowerCase() !== roleFilter.value.toLowerCase()) return false
    if (moduleFilter.value !== 'all' && item.module !== moduleFilter.value) return false
    if (actionFilter.value !== 'all' && item.action !== actionFilter.value) return false
    if (dateFilter.value === 'today' && !isSameDay(item.timestamp)) return false
    if (dateFilter.value === '7d' && !isWithinDays(item.timestamp, 7)) return false
    if (dateFilter.value === '30d' && !isWithinDays(item.timestamp, 30)) return false
    if (dateFilter.value === 'custom' && !isInCustomRange(item.timestamp)) return false
    if (!q) return true
    return (
      item.id.toLowerCase().includes(q) ||
      item.username.toLowerCase().includes(q) ||
      String(item.user_id || '').toLowerCase().includes(q) ||
      item.user_role.toLowerCase().includes(q) ||
      item.activity_type.toLowerCase().includes(q) ||
      item.module.toLowerCase().includes(q) ||
      item.action.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      String(item.reference_id || '').toLowerCase().includes(q)
    )
  })

  if (sortOrder.value === 'asc') {
    return [...list].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  }
  return list
})

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const currentPage = computed(() => Math.min(page.value, pageCount.value))
const paged = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filtered.value.slice(start, start + pageSize.value)
})
const showingStart = computed(() => (filtered.value.length ? (currentPage.value - 1) * pageSize.value + 1 : 0))
const showingEnd = computed(() => Math.min(currentPage.value * pageSize.value, filtered.value.length))

const selectedIndex = computed(() => {
  if (!selectedActivity.value) return -1
  return filtered.value.findIndex((r) => r.id === selectedActivity.value.id)
})

function stepSelectedActivity(delta) {
  const idx = selectedIndex.value
  if (idx < 0) return
  const next = filtered.value[idx + delta]
  if (next) {
    selectedActivity.value = next
    const targetPage = Math.floor((idx + delta) / pageSize.value) + 1
    if (targetPage !== page.value) {
      page.value = targetPage
    }
  }
}

const topUsersList = computed(() => {
  const counts = new Map()
  const total = Math.max(1, activeRecords.value.length)
  for (const item of activeRecords.value) {
    const key = item.username
    const existing = counts.get(key) || { key, username: item.username, role: item.user_role, count: 0 }
    existing.count += 1
    counts.set(key, existing)
  }
  const sorted = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 4)
  const max = sorted[0]?.count || 1
  return sorted.map((u) => ({
    ...u,
    pct: Math.max(12, Math.round((u.count / max) * 100)),
    sharePct: Math.max(1, Math.round((u.count / total) * 100)),
  }))
})

const trendDays = computed(() => {
  const now = new Date()
  const buckets = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    buckets.push({
      key: localDateKey(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      fullLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      isToday: offset === 0,
      count: 0,
    })
  }
  for (const item of activeRecords.value) {
    const key = localDateKey(item.timestamp)
    const hit = buckets.find((b) => b.key === key)
    if (hit) hit.count += 1
  }
  const max = Math.max(1, ...buckets.map((b) => b.count))
  return buckets.map((b) => ({ ...b, max }))
})

const topModuleEntry = computed(() => {
  const modCounts = new Map()
  for (const r of activeRecords.value) {
    modCounts.set(r.module, (modCounts.get(r.module) || 0) + 1)
  }
  return [...modCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null
})

const summaryCards = computed(() => {
  const active = activeRecords.value
  const todayCount = active.filter((r) => isSameDay(r.timestamp)).length
  const last7Count = active.filter((r) => isWithinDays(r.timestamp, 7)).length
  const topUser = topUsersList.value[0]
  const topMod = topModuleEntry.value

  return [
    {
      key: 'total',
      label: 'Total Activities',
      value: active.length.toLocaleString(),
      note: `${archivedRecords.value.length} archived · ${retentionPolicy.value.retentionDays}d retention`,
      tone: 'neutral',
      icon: 'total',
      toggleable: false,
      active: viewScope.value === 'active' && !hasActiveFilters.value,
      actionLabel: hasActiveFilters.value ? 'Show all' : '',
      actionHint: 'Show all active activity logs',
    },
    {
      key: '7d',
      label: '7-Day Volume',
      value: last7Count.toLocaleString(),
      note: `${todayCount} logged today`,
      tone: 'success',
      icon: 'today',
      toggleable: true,
      active: dateFilter.value === '7d',
      actionLabel: 'Filter 7d',
      actionHint: 'Toggle Last 7 days filter',
    },
    {
      key: 'topUser',
      label: 'Most Active User',
      value: topUser ? topUser.username : '—',
      note: topUser ? `${topUser.count} actions · ${topUser.role}` : 'No recorded users yet',
      tone: 'indigo',
      icon: 'topUser',
      disabled: !topUser,
      toggleable: true,
      active: Boolean(topUser && userFilter.value === topUser.username),
      payload: topUser?.username || '',
      actionLabel: 'Filter user',
      actionHint: topUser ? `Filter logs by ${topUser.username}` : '',
    },
    {
      key: 'topModule',
      label: 'Top Module',
      value: topMod ? topMod[0] : '—',
      note: topMod ? `${topMod[1]} recorded activities` : 'No module data yet',
      tone: 'amber',
      icon: 'topModule',
      disabled: !topMod,
      toggleable: true,
      active: Boolean(topMod && moduleFilter.value === topMod[0]),
      payload: topMod?.[0] || '',
      actionLabel: 'Filter module',
      actionHint: topMod ? `Filter logs by ${topMod[0]}` : '',
    },
  ]
})

function handleSelectStatCard(card) {
  if (!card || card.disabled) return
  viewScope.value = 'active'
  if (card.key === 'total') {
    resetFilters()
  } else if (card.key === '7d') {
    dateFilter.value = dateFilter.value === '7d' ? 'all' : '7d'
    dateFrom.value = ''
    dateTo.value = ''
  } else if (card.key === 'topUser' && card.payload) {
    userFilter.value = userFilter.value === card.payload ? 'all' : card.payload
  } else if (card.key === 'topModule' && card.payload) {
    moduleFilter.value = moduleFilter.value === card.payload ? 'all' : card.payload
  }
}

const drawerUserHistory = computed(() => {
  if (!selectedActivity.value) return []
  const targetUser = selectedActivity.value.username
  return records.value
    .filter((r) => r.username === targetUser)
    .slice(0, 8)
})

function buildQueryFromState() {
  const query = {}
  const q = search.value.trim()
  if (q) query.q = q
  if (userFilter.value !== 'all') query.user = userFilter.value
  if (roleFilter.value !== 'all') query.role = roleFilter.value
  if (moduleFilter.value !== 'all') query.module = moduleFilter.value
  if (actionFilter.value !== 'all') query.action = actionFilter.value
  if (dateFilter.value !== 'all') query.range = dateFilter.value
  if (dateFilter.value === 'custom' && dateFrom.value) query.from = dateFrom.value
  if (dateFilter.value === 'custom' && dateTo.value) query.to = dateTo.value
  if (viewMode.value === 'timeline') query.view = 'timeline'
  if (sortOrder.value === 'asc') query.sort = 'asc'
  return query
}

watch(
  [viewScope, viewMode, sortOrder, pageSize, search, userFilter, roleFilter, moduleFilter, actionFilter, dateFilter, dateFrom, dateTo],
  () => {
    page.value = 1
    if (syncingFromRoute) return
    const nextQuery = buildQueryFromState()
    const currentQuery = {
      ...(typeof route.query.q === 'string' && route.query.q ? { q: route.query.q } : {}),
      ...(typeof route.query.user === 'string' && route.query.user ? { user: route.query.user } : {}),
      ...(typeof route.query.role === 'string' && route.query.role ? { role: route.query.role } : {}),
      ...(typeof route.query.module === 'string' && route.query.module ? { module: route.query.module } : {}),
      ...(typeof route.query.action === 'string' && route.query.action ? { action: route.query.action } : {}),
      ...(typeof route.query.range === 'string' && route.query.range ? { range: route.query.range } : {}),
      ...(typeof route.query.from === 'string' && route.query.from ? { from: route.query.from } : {}),
      ...(typeof route.query.to === 'string' && route.query.to ? { to: route.query.to } : {}),
      ...(route.query.view === 'timeline' ? { view: 'timeline' } : {}),
      ...(route.query.sort === 'asc' ? { sort: 'asc' } : {}),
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
    userFilter.value = typeof q.user === 'string' && q.user ? q.user : 'all'
    roleFilter.value = typeof q.role === 'string' && q.role ? q.role : 'all'
    moduleFilter.value = typeof q.module === 'string' && q.module ? q.module : 'all'
    actionFilter.value = typeof q.action === 'string' && q.action ? q.action : 'all'
    dateFilter.value = typeof q.range === 'string' && q.range ? q.range : 'all'
    dateFrom.value = typeof q.from === 'string' ? q.from : ''
    dateTo.value = typeof q.to === 'string' ? q.to : ''
    viewMode.value = q.view === 'timeline' ? 'timeline' : 'table'
    sortOrder.value = q.sort === 'asc' ? 'asc' : 'desc'
    page.value = 1
    syncingFromRoute = false
  }
)

function resetFilters() {
  search.value = ''
  userFilter.value = 'all'
  roleFilter.value = 'all'
  moduleFilter.value = 'all'
  actionFilter.value = 'all'
  dateFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
  page.value = 1
}

function handlePivotUser(username) {
  if (!username) return
  userFilter.value = username
  selectedActivity.value = null
  showToast(`Filtered activity logs to ${username}`)
}

function handlePivotModule(mod) {
  if (!mod) return
  moduleFilter.value = mod
  selectedActivity.value = null
  showToast(`Filtered activity logs to ${mod}`)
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

function actionClass(action) {
  const a = String(action || '').toUpperCase()
  if (['CREATE', 'LOGIN', 'SUBMIT'].includes(a)) return 'is-create'
  if (['UPDATE'].includes(a)) return 'is-update'
  if (['DELETE', 'LOGOUT'].includes(a)) return 'is-delete'
  if (['EXPORT', 'DOWNLOAD'].includes(a)) return 'is-export'
  return 'is-view'
}

function roleClass(role) {
  const r = String(role || '').toLowerCase()
  if (r.includes('admin')) return 'is-admin'
  if (r.includes('instructor')) return 'is-instructor'
  return 'is-student'
}

function exportCsv() {
  if (!canExport.value || !filtered.value.length) return
  const headers = [
    'ID',
    'Timestamp',
    'User ID',
    'Username',
    'User Role',
    'Activity Type',
    'Module',
    'Action',
    'Description',
    'Reference ID',
    'Archived',
  ]
  const rows = filtered.value.map((r) => [
    r.id,
    r.timestamp,
    r.user_id || '',
    r.username,
    r.user_role,
    r.activity_type,
    r.module,
    r.action,
    r.description,
    r.reference_id || '',
    r.archived ? 'Yes' : 'No',
  ])
  const filename = `turnly-activity-logs-${viewScope.value}.csv`
  downloadBlob(toCsv([headers, ...rows]), filename, 'text/csv;charset=utf-8')
  showToast(`Exported ${filtered.value.length} activity record${filtered.value.length === 1 ? '' : 's'}`)

  void logActivity({
    activity_type: 'REPORT',
    module: 'Activity Logs',
    action: 'EXPORT',
    description: `Exported ${filtered.value.length} ${viewScope.value} activity records to CSV`,
    reference_id: filename,
  }).then(() => loadActivityLogs())
}

function handleSaveRetention(policy) {
  store.saveRetentionPolicy(policy)
  retentionModalOpen.value = false
  showToast(`Retention policy saved (${retentionPolicy.value.retentionDays} days)`)
}

async function handleArchiveOlder(days) {
  if (!canManageRetention.value) return
  busyRetention.value = true
  try {
    const archivedCount = await store.archiveOlder(days)
    await loadActivityLogs()
    showToast(
      archivedCount
        ? `Archived ${archivedCount} activity record${archivedCount === 1 ? '' : 's'} older than ${days} days`
        : 'No active records exceeded the retention window'
    )
  } finally {
    busyRetention.value = false
  }
}

async function handleToggleSingleArchive(activity) {
  if (!canManageRetention.value || !activity) return
  busyRetention.value = true
  try {
    const nextArchived = !activity.archived
    await store.toggleArchived(activity)
    await loadActivityLogs()
    showToast(nextArchived ? `Archived ${activity.id}` : `Restored ${activity.id} to active logs`)
  } catch {
    showToast('Unable to update activity archive state')
  } finally {
    busyRetention.value = false
  }
}

async function handlePurgeArchived() {
  if (!canManageRetention.value) return
  busyRetention.value = true
  try {
    const purgedCount = await store.purgeArchived()
    await loadActivityLogs()
    showToast(`Purged ${purgedCount} archived activity record${purgedCount === 1 ? '' : 's'}`)
  } finally {
    busyRetention.value = false
  }
}

const syncedLabel = computed(() => {
  if (!lastRefreshedAt.value) return ''
  return lastRefreshedAt.value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
})
</script>

<template>
  <div class="admin-transactions">
    <header class="tx-heading">
      <div class="tx-heading-copy">
        <div class="tx-heading-title-row">
          <h1>Activity Logs</h1>
          <span class="tx-collection-pill" title="Backed by the independent activity_logs JSON DB collection">
            <code>activity_logs</code>
          </span>
          <span v-if="syncedLabel && !loading" class="tx-sync-note">
            Synced {{ syncedLabel }}
          </span>
        </div>
        <p>
          Track everyday workspace interactions—sign-ins, views, searches, submissions, and downloads.
          Looking for security or permission changes?
          <NuxtLink to="/admin/auditlogs" class="tx-cross-link">
            <ShieldCheck :size="13" aria-hidden="true" />
            Open Audit Logs
          </NuxtLink>
        </p>
      </div>

      <div v-if="canView" class="tx-heading-actions">
        <button
          v-if="canManageRetention"
          type="button"
          class="tx-refresh-btn"
          @click="retentionModalOpen = true"
        >
          <Archive :size="14" aria-hidden="true" />
          Retention ({{ retentionPolicy.retentionDays }}d)
          <span v-if="eligibleForArchiveCount > 0" class="tx-eligible-dot" :title="`${eligibleForArchiveCount} eligible for archive`">
            {{ eligibleForArchiveCount }}
          </span>
        </button>
        <button
          type="button"
          class="tx-refresh-btn"
          :disabled="loading"
          @click="loadActivityLogs({ manual: true })"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading }" aria-hidden="true" />
          {{ loading ? 'Syncing…' : 'Refresh' }}
        </button>
        <button
          v-if="canExport"
          type="button"
          class="tx-export-btn"
          :disabled="loading || !filtered.length"
          @click="exportCsv"
        >
          <Download :size="15" aria-hidden="true" />
          Export CSV
          <span v-if="filtered.length" class="tx-export-count">{{ filtered.length }}</span>
        </button>
      </div>
    </header>

    <section v-if="!canView" class="tx-card tx-restricted" role="alert">
      <Lock :size="24" aria-hidden="true" />
      <h2>Access Restricted</h2>
      <p>Your current role does not include the <code>activity_logs.view</code> permission.</p>
    </section>

    <template v-else>
      <AdminTransactionsStatsGrid
        :cards="summaryCards"
        :loading="loading"
        @select-card="handleSelectStatCard"
      />

      <AdminTransactionsInsightsStrip
        :trend-days="trendDays"
        :top-users="topUsersList"
        :active-user-filter="userFilter"
        :selected-day-key="selectedDayKey"
        :loading="loading"
        @filter-user="userFilter = $event"
        @filter-day="handleFilterDay"
      />

      <AdminTransactionsTableCard
        v-model:view-scope="viewScope"
        v-model:view-mode="viewMode"
        v-model:sort-order="sortOrder"
        v-model:page-size="pageSize"
        v-model:search="search"
        v-model:user-filter="userFilter"
        v-model:role-filter="roleFilter"
        v-model:module-filter="moduleFilter"
        v-model:action-filter="actionFilter"
        v-model:date-filter="dateFilter"
        v-model:date-from="dateFrom"
        v-model:date-to="dateTo"
        v-model:page="page"
        :selected-id="selectedActivity?.id || ''"
        :active-count="activeRecords.length"
        :archived-count="archivedRecords.length"
        :user-options="userOptions"
        :role-options="ROLE_OPTIONS"
        :module-options="moduleOptions"
        :action-options="actionOptions"
        :date-options="DATE_OPTIONS"
        :active-filter-chips="activeFilterChips"
        :has-active-filters="hasActiveFilters"
        :loading="loading"
        :error="error"
        :total-records="scopedRecords.length"
        :filtered-count="filtered.length"
        :paged="paged"
        :current-page="currentPage"
        :page-count="pageCount"
        :showing-start="showingStart"
        :showing-end="showingEnd"
        :format-date-time="formatDateTime"
        :format-relative="formatRelative"
        :action-class="actionClass"
        :role-class="roleClass"
        @remove-chip="handleRemoveChip"
        @reset="resetFilters"
        @retry="loadActivityLogs()"
        @select="selectedActivity = $event"
      />

      <footer class="tx-page-foot">
        Turnly · Administration · Activity Logs (<code>activity_logs</code> JSON collection) · Strictly separated from security audit trails (<code>audit_logs</code>).
      </footer>

      <LazyAdminTransactionsDrawer
        :activity="selectedActivity"
        :user-history="drawerUserHistory"
        :position-index="selectedIndex"
        :total-filtered="filtered.length"
        :can-manage-retention="canManageRetention"
        :archiving="busyRetention"
        :format-date-time="formatDateTime"
        :format-time-only="formatTimeOnly"
        :action-class="actionClass"
        :role-class="roleClass"
        @close="selectedActivity = null"
        @step="stepSelectedActivity"
        @pivot-user="handlePivotUser"
        @pivot-module="handlePivotModule"
        @toggle-archive="handleToggleSingleArchive"
        @select-related="selectedActivity = $event"
      />

      <LazyAdminTransactionsRetentionModal
        :open="retentionModalOpen"
        :retention-days="retentionPolicy.retentionDays"
        :auto-archive="retentionPolicy.autoArchive"
        :eligible-count="eligibleForArchiveCount"
        :archived-count="archivedRecords.length"
        :busy="busyRetention"
        @close="retentionModalOpen = false"
        @save="handleSaveRetention"
        @archive-older="handleArchiveOlder"
        @purge-archived="handlePurgeArchived"
      />
    </template>

    <Transition name="turnly-toast">
      <div v-if="toast" class="tx-toast" role="status" aria-live="polite">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-transactions.css"></style>
