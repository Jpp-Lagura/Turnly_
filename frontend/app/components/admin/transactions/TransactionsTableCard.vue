<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertCircle,
  Archive,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronDown,
  Clock,
  Download,
  Eye,
  History,
  LayoutList,
  LogIn,
  LogOut,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-vue-next'

const props = defineProps({
  viewScope: { type: String, required: true },
  viewMode: { type: String, default: 'table' },
  sortOrder: { type: String, default: 'desc' },
  pageSize: { type: Number, default: 10 },
  selectedId: { type: String, default: '' },
  activeCount: { type: Number, required: true },
  archivedCount: { type: Number, required: true },
  search: { type: String, required: true },
  userFilter: { type: String, required: true },
  roleFilter: { type: String, required: true },
  moduleFilter: { type: String, required: true },
  actionFilter: { type: String, required: true },
  dateFilter: { type: String, required: true },
  dateFrom: { type: String, default: '' },
  dateTo: { type: String, default: '' },
  userOptions: { type: Array, required: true },
  roleOptions: { type: Array, required: true },
  moduleOptions: { type: Array, required: true },
  actionOptions: { type: Array, required: true },
  dateOptions: { type: Array, required: true },
  activeFilterChips: { type: Array, default: () => [] },
  hasActiveFilters: { type: Boolean, required: true },
  loading: { type: Boolean, required: true },
  error: { type: String, required: true },
  totalRecords: { type: Number, required: true },
  filteredCount: { type: Number, required: true },
  paged: { type: Array, required: true },
  currentPage: { type: Number, required: true },
  pageCount: { type: Number, required: true },
  showingStart: { type: Number, required: true },
  showingEnd: { type: Number, required: true },
  formatDateTime: { type: Function, required: true },
  formatRelative: { type: Function, required: true },
  actionClass: { type: Function, required: true },
  roleClass: { type: Function, required: true },
})

const emit = defineEmits([
  'update:viewScope',
  'update:viewMode',
  'update:sortOrder',
  'update:pageSize',
  'update:search',
  'update:userFilter',
  'update:roleFilter',
  'update:moduleFilter',
  'update:actionFilter',
  'update:dateFilter',
  'update:dateFrom',
  'update:dateTo',
  'update:page',
  'remove-chip',
  'reset',
  'retry',
  'select',
])

const searchInputRef = ref(null)

function onSlashShortcut(event) {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
  const tag = document.activeElement?.tagName?.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable) {
    return
  }
  if (document.querySelector('[aria-modal="true"]')) return
  event.preventDefault()
  searchInputRef.value?.focus()
}

onMounted(() => window.addEventListener('keydown', onSlashShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', onSlashShortcut))

function initialsOf(username) {
  const clean = String(username || '').trim()
  if (!clean) return '?'
  const parts = clean.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return clean.slice(0, 2).toUpperCase()
}

function actionIcon(action) {
  const a = String(action || '').toUpperCase()
  if (a === 'LOGIN') return LogIn
  if (a === 'LOGOUT') return LogOut
  if (a === 'CREATE' || a === 'SUBMIT') return Plus
  if (a === 'UPDATE') return PenLine
  if (a === 'DELETE') return Trash2
  if (a === 'EXPORT' || a === 'DOWNLOAD') return Download
  if (a === 'SEARCH') return Search
  return Eye
}

function formatClock(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '—')
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function dayHeading(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Unknown Date'
  const now = new Date()
  const todayStr = now.toDateString()
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()
  if (d.toDateString() === todayStr) {
    return `Today · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
  }
  if (d.toDateString() === yest) {
    return `Yesterday · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
  }
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

const timelineGroups = computed(() => {
  const groups = []
  let currentKey = ''
  let currentGroup = null

  for (const item of props.paged) {
    const d = new Date(item.timestamp)
    const key = Number.isNaN(d.getTime())
      ? 'unknown'
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (key !== currentKey || !currentGroup) {
      currentKey = key
      currentGroup = {
        key,
        label: dayHeading(item.timestamp),
        items: [],
      }
      groups.push(currentGroup)
    }
    currentGroup.items.push(item)
  }
  return groups
})

const visiblePages = computed(() => {
  const total = props.pageCount
  const cur = props.currentPage
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages = [1]
  if (cur > 3) pages.push('…')
  const start = Math.max(2, cur - 1)
  const end = Math.min(total - 1, cur + 1)
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (cur < total - 2) pages.push('…')
  pages.push(total)
  return pages
})
</script>

<template>
  <section class="tx-card" aria-label="Activity log explorer">
    <!-- Top Scope & View Switcher Bar -->
    <div class="tx-scope-bar">
      <div class="tx-scope-tabs" role="tablist" aria-label="Activity log view scope">
        <button
          type="button"
          role="tab"
          class="tx-scope-tab"
          :class="{ 'is-active': viewScope === 'active' }"
          :aria-selected="viewScope === 'active'"
          @click="emit('update:viewScope', 'active')"
        >
          Active Logs
          <span class="tx-scope-badge">{{ activeCount }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tx-scope-tab"
          :class="{ 'is-active': viewScope === 'archived' }"
          :aria-selected="viewScope === 'archived'"
          @click="emit('update:viewScope', 'archived')"
        >
          <Archive :size="13" aria-hidden="true" />
          Archived
          <span class="tx-scope-badge">{{ archivedCount }}</span>
        </button>
      </div>

      <div class="tx-view-controls">
        <span class="tx-count-note" aria-live="polite">
          <strong>{{ filteredCount }}</strong> matching {{ filteredCount === 1 ? 'record' : 'records' }}
        </span>

        <button
          type="button"
          class="tx-sort-btn"
          :title="sortOrder === 'desc' ? 'Sorted newest first. Click for oldest first' : 'Sorted oldest first. Click for newest first'"
          @click="emit('update:sortOrder', sortOrder === 'desc' ? 'asc' : 'desc')"
        >
          <ArrowDownWideNarrow v-if="sortOrder === 'desc'" :size="14" aria-hidden="true" />
          <ArrowUpNarrowWide v-else :size="14" aria-hidden="true" />
          <span>{{ sortOrder === 'desc' ? 'Newest' : 'Oldest' }}</span>
        </button>

        <div class="tx-view-toggle" role="group" aria-label="Display layout">
          <button
            type="button"
            class="tx-view-btn"
            :class="{ 'is-active': viewMode === 'table' }"
            :aria-pressed="viewMode === 'table'"
            @click="emit('update:viewMode', 'table')"
          >
            <LayoutList :size="14" aria-hidden="true" />
            <span>Table</span>
          </button>
          <button
            type="button"
            class="tx-view-btn"
            :class="{ 'is-active': viewMode === 'timeline' }"
            :aria-pressed="viewMode === 'timeline'"
            @click="emit('update:viewMode', 'timeline')"
          >
            <History :size="14" aria-hidden="true" />
            <span>Timeline</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Search & Filter Controls -->
    <div class="tx-toolbar">
      <div class="tx-filters-left">
        <div class="tx-search">
          <Search :size="15" aria-hidden="true" />
          <input
            ref="searchInputRef"
            :value="search"
            type="search"
            placeholder="Search user, module, action, description, or ref ID..."
            aria-label="Search activity logs"
            @input="emit('update:search', $event.target.value)"
          >
          <button
            v-if="search"
            type="button"
            class="tx-search-clear"
            aria-label="Clear search query"
            @click="emit('update:search', '')"
          >
            <X :size="13" aria-hidden="true" />
          </button>
          <kbd v-else class="tx-kbd" aria-hidden="true">/</kbd>
        </div>

        <label class="tx-select" :class="{ 'has-value': userFilter !== 'all' }">
          <select
            :value="userFilter"
            aria-label="Filter by user"
            @change="emit('update:userFilter', $event.target.value)"
          >
            <option v-for="opt in userOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="tx-select" :class="{ 'has-value': roleFilter !== 'all' }">
          <select
            :value="roleFilter"
            aria-label="Filter by role"
            @change="emit('update:roleFilter', $event.target.value)"
          >
            <option v-for="opt in roleOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="tx-select" :class="{ 'has-value': moduleFilter !== 'all' }">
          <select
            :value="moduleFilter"
            aria-label="Filter by module"
            @change="emit('update:moduleFilter', $event.target.value)"
          >
            <option v-for="opt in moduleOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="tx-select" :class="{ 'has-value': actionFilter !== 'all' }">
          <select
            :value="actionFilter"
            aria-label="Filter by action type"
            @change="emit('update:actionFilter', $event.target.value)"
          >
            <option v-for="opt in actionOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="tx-select" :class="{ 'has-value': dateFilter !== 'all' }">
          <select
            :value="dateFilter"
            aria-label="Filter by date range"
            @change="emit('update:dateFilter', $event.target.value)"
          >
            <option v-for="opt in dateOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <template v-if="dateFilter === 'custom'">
          <label class="tx-date-input">
            <span>From</span>
            <input
              :value="dateFrom"
              type="date"
              aria-label="Start date"
              @input="emit('update:dateFrom', $event.target.value)"
            >
          </label>
          <label class="tx-date-input">
            <span>To</span>
            <input
              :value="dateTo"
              type="date"
              aria-label="End date"
              @input="emit('update:dateTo', $event.target.value)"
            >
          </label>
        </template>

        <button
          type="button"
          class="tx-reset-btn"
          :disabled="!hasActiveFilters"
          @click="emit('reset')"
        >
          <RotateCcw :size="13" aria-hidden="true" />
          Reset
        </button>
      </div>
    </div>

    <!-- Active Filter Chips Strip -->
    <div v-if="activeFilterChips.length" class="tx-chips-bar" role="region" aria-label="Active filters">
      <span class="tx-chips-label">Filtered by:</span>
      <div class="tx-chips-list">
        <span v-for="chip in activeFilterChips" :key="chip.key" class="tx-filter-chip">
          <span class="tx-chip-cat">{{ chip.category }}:</span>
          <strong>{{ chip.value }}</strong>
          <button
            type="button"
            class="tx-chip-remove"
            :aria-label="`Remove ${chip.category} filter ${chip.value}`"
            @click="emit('remove-chip', chip.key)"
          >
            <X :size="12" aria-hidden="true" />
          </button>
        </span>
      </div>
      <button type="button" class="tx-chips-clear-all" @click="emit('reset')">
        Clear all
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="tx-state tx-loading" role="status" aria-live="polite">
      <div v-for="n in 6" :key="n" class="tx-skeleton-row" />
      <p>Loading activity_logs collection…</p>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="tx-state tx-error" role="alert">
      <AlertCircle :size="26" aria-hidden="true" />
      <h3>Unable to load activity logs</h3>
      <p>{{ error }}</p>
      <button type="button" class="tx-retry-btn" @click="emit('retry')">
        <RefreshCw :size="14" aria-hidden="true" />
        Retry
      </button>
    </div>

    <!-- Empty State -->
    <div v-else-if="!filteredCount" class="tx-state tx-empty-box">
      <Clock :size="28" aria-hidden="true" />
      <h3>
        {{
          viewScope === 'archived'
            ? 'No archived activity logs'
            : totalRecords
              ? 'No matching activity logs'
              : 'No activity logs recorded yet'
        }}
      </h3>
      <p>
        {{
          hasActiveFilters
            ? 'No events matched your current search or filter combination. Try removing a filter chip above.'
            : viewScope === 'archived'
              ? 'Archived activity records older than your retention window will appear here.'
              : 'Everyday user activities (sign-ins, views, searches, updates, downloads) will appear here.'
        }}
      </p>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="tx-retry-btn"
        @click="emit('reset')"
      >
        <RotateCcw :size="14" aria-hidden="true" />
        Reset all filters
      </button>
    </div>

    <!-- Data Views (Table OR Chronological Timeline) -->
    <template v-else>
      <!-- VIEW A: Table -->
      <div v-if="viewMode === 'table'" class="tx-table-wrap">
        <table class="tx-table">
          <thead>
            <tr>
              <th scope="col">Timestamp</th>
              <th scope="col">User</th>
              <th scope="col">Module</th>
              <th scope="col">Action</th>
              <th scope="col">Description</th>
              <th scope="col" class="tx-action-col"><span class="visually-hidden">Inspect</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in paged"
              :key="item.id"
              class="tx-row-clickable"
              :class="{ 'is-selected': selectedId === item.id }"
              @click="emit('select', item)"
            >
              <td class="tx-time" data-label="Timestamp">
                <strong>{{ formatDateTime(item.timestamp) }}</strong>
                <small>{{ formatRelative(item.timestamp) }} · <span class="tx-mono-inline">{{ item.id }}</span></small>
              </td>
              <td data-label="User">
                <div class="tx-actor-row">
                  <span class="tx-user-avatar" :class="roleClass(item.user_role)" aria-hidden="true">
                    {{ initialsOf(item.username) }}
                  </span>
                  <div class="tx-actor-cell">
                    <div class="tx-actor-top">
                      <strong>{{ item.username }}</strong>
                      <span class="tx-role-chip" :class="roleClass(item.user_role)">{{ item.user_role }}</span>
                    </div>
                    <small v-if="item.user_id">{{ item.user_id }}</small>
                  </div>
                </div>
              </td>
              <td data-label="Module">
                <div class="tx-module-cell">
                  <span class="tx-type-tag">{{ item.module }}</span>
                </div>
              </td>
              <td data-label="Action">
                <span class="tx-action-pill" :class="actionClass(item.action)">
                  <component :is="actionIcon(item.action)" :size="11" aria-hidden="true" />
                  {{ item.action }}
                </span>
              </td>
              <td class="tx-desc tx-desc--left" data-label="Description">
                <div class="tx-desc-main">{{ item.description }}</div>
                <small v-if="item.reference_id || item.archived" class="tx-where-sub">
                  <span v-if="item.reference_id" class="tx-ref-code">Ref: {{ item.reference_id }}</span>
                  <span v-if="item.archived" class="tx-archived-tag">Archived</span>
                </small>
              </td>
              <td class="tx-details-col" data-label="Details">
                <button
                  type="button"
                  class="tx-details-btn"
                  :aria-label="`Inspect activity ${item.id} by ${item.username}`"
                  @click.stop="emit('select', item)"
                >
                  <Eye :size="14" aria-hidden="true" />
                  <span>Inspect</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- VIEW B: Chronological Timeline Stream -->
      <div v-else class="tx-stream" role="feed" aria-label="Chronological activity stream">
        <section v-for="group in timelineGroups" :key="group.key" class="tx-stream-group">
          <header class="tx-stream-date-head">
            <h3>{{ group.label }}</h3>
            <span>{{ group.items.length }} {{ group.items.length === 1 ? 'event' : 'events' }}</span>
          </header>

          <ol class="tx-stream-list">
            <li v-for="item in group.items" :key="item.id" class="tx-stream-item">
              <span class="tx-stream-rail-dot" :class="actionClass(item.action)" aria-hidden="true" />
              <button
                type="button"
                class="tx-stream-card"
                :class="{ 'is-selected': selectedId === item.id }"
                @click="emit('select', item)"
              >
                <div class="tx-stream-top">
                  <div class="tx-stream-actor">
                    <span class="tx-user-avatar" :class="roleClass(item.user_role)" aria-hidden="true">
                      {{ initialsOf(item.username) }}
                    </span>
                    <strong>{{ item.username }}</strong>
                    <span class="tx-role-chip" :class="roleClass(item.user_role)">{{ item.user_role }}</span>
                    <span class="tx-action-pill" :class="actionClass(item.action)">
                      <component :is="actionIcon(item.action)" :size="11" aria-hidden="true" />
                      {{ item.action }}
                    </span>
                    <span class="tx-type-tag">{{ item.module }}</span>
                  </div>
                  <div class="tx-stream-time">
                    <time :datetime="item.timestamp">{{ formatClock(item.timestamp) }}</time>
                    <small>{{ formatRelative(item.timestamp) }}</small>
                  </div>
                </div>

                <p class="tx-stream-desc">{{ item.description }}</p>

                <div class="tx-stream-foot">
                  <div class="tx-stream-tags">
                    <span class="tx-mono-tag">{{ item.id }}</span>
                    <span v-if="item.reference_id" class="tx-ref-code">Ref: {{ item.reference_id }}</span>
                    <span v-if="item.archived" class="tx-archived-tag">Archived</span>
                  </div>
                  <span class="tx-stream-inspect" aria-hidden="true">
                    Inspect details →
                  </span>
                </div>
              </button>
            </li>
          </ol>
        </section>
      </div>

      <!-- Pagination & Page Size Footer -->
      <footer class="tx-footer">
        <div class="tx-footer-left">
          <span>
            Showing <strong>{{ showingStart }}–{{ showingEnd }}</strong> of <strong>{{ filteredCount }}</strong> activities
          </span>
          <label class="tx-pagesize-label">
            <span>Rows:</span>
            <select
              :value="pageSize"
              aria-label="Rows per page"
              @change="emit('update:pageSize', Number($event.target.value))"
            >
              <option :value="10">10</option>
              <option :value="25">25</option>
              <option :value="50">50</option>
            </select>
          </label>
        </div>

        <nav class="tx-pagination" aria-label="Activity logs pagination">
          <button
            type="button"
            :disabled="currentPage <= 1"
            @click="emit('update:page', currentPage - 1)"
          >
            Previous
          </button>

          <template v-for="(p, idx) in visiblePages" :key="`${p}-${idx}`">
            <span v-if="p === '…'" class="tx-page-ellipsis" aria-hidden="true">…</span>
            <button
              v-else
              type="button"
              :class="{ current: p === currentPage }"
              :aria-current="p === currentPage ? 'page' : undefined"
              @click="emit('update:page', p)"
            >
              {{ p }}
            </button>
          </template>

          <button
            type="button"
            :disabled="currentPage >= pageCount"
            @click="emit('update:page', currentPage + 1)"
          >
            Next
          </button>
        </nav>
      </footer>
    </template>
  </section>
</template>
