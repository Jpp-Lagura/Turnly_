<script setup>
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-vue-next'
import { isPasswordResetAuditEvent } from '~/utils/audit-logs'

defineProps({
  search: { type: String, required: true },
  actorFilter: { type: String, required: true },
  categoryFilter: { type: String, required: true },
  targetTypeFilter: { type: String, required: true },
  actionFilter: { type: String, required: true },
  statusFilter: { type: String, required: true },
  dateFilter: { type: String, required: true },
  dateFrom: { type: String, default: '' },
  dateTo: { type: String, default: '' },
  passwordResetsOnly: { type: Boolean, default: false },
  passwordResetCount: { type: Number, default: 0 },
  actorOptions: { type: Array, required: true },
  categoryOptions: { type: Array, required: true },
  targetTypeOptions: { type: Array, required: true },
  actionOptions: { type: Array, required: true },
  statusOptions: { type: Array, required: true },
  dateOptions: { type: Array, required: true },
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
  recordStatusMap: { type: Object, default: () => ({}) },
  formatDateTime: { type: Function, required: true },
  formatRelative: { type: Function, required: true },
  statusClass: { type: Function, required: true },
  roleClass: { type: Function, required: true },
  summarizeDiff: { type: Function, required: true },
})

const emit = defineEmits([
  'update:search',
  'update:actorFilter',
  'update:categoryFilter',
  'update:targetTypeFilter',
  'update:actionFilter',
  'update:statusFilter',
  'update:dateFilter',
  'update:dateFrom',
  'update:dateTo',
  'update:passwordResetsOnly',
  'update:page',
  'reset',
  'retry',
  'select',
])
</script>

<template>
  <section class="al-card">
    <div class="al-toolbar">
      <div class="al-filters">
        <label class="al-search">
          <Search :size="15" aria-hidden="true" />
          <input
            :value="search"
            type="search"
            placeholder="Search actor, event ID, target, action, correlation ID..."
            aria-label="Search audit logs"
            @input="emit('update:search', $event.target.value)"
          >
        </label>

        <label class="al-select">
          <select
            :value="actorFilter"
            aria-label="Filter by actor"
            @change="emit('update:actorFilter', $event.target.value)"
          >
            <option v-for="opt in actorOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="al-select">
          <select
            :value="categoryFilter"
            aria-label="Filter by event category"
            @change="emit('update:categoryFilter', $event.target.value)"
          >
            <option v-for="opt in categoryOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="al-select">
          <select
            :value="targetTypeFilter"
            aria-label="Filter by target type"
            @change="emit('update:targetTypeFilter', $event.target.value)"
          >
            <option v-for="opt in targetTypeOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="al-select">
          <select
            :value="actionFilter"
            aria-label="Filter by action"
            @change="emit('update:actionFilter', $event.target.value)"
          >
            <option v-for="opt in actionOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="al-select">
          <select
            :value="statusFilter"
            aria-label="Filter by status"
            @change="emit('update:statusFilter', $event.target.value)"
          >
            <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <label class="al-select">
          <select
            :value="dateFilter"
            aria-label="Filter by date range"
            @change="emit('update:dateFilter', $event.target.value)"
          >
            <option v-for="opt in dateOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <template v-if="dateFilter === 'custom'">
          <label class="al-date-input">
            <span>From</span>
            <input
              :value="dateFrom"
              type="date"
              aria-label="Start date"
              @input="emit('update:dateFrom', $event.target.value)"
            >
          </label>
          <label class="al-date-input">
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
          class="al-quick-filter"
          :class="{ 'is-active': passwordResetsOnly }"
          :aria-pressed="passwordResetsOnly"
          @click="emit('update:passwordResetsOnly', !passwordResetsOnly)"
        >
          <KeyRound :size="13" aria-hidden="true" />
          Password resets
          <span v-if="passwordResetCount > 0" class="al-quick-count">{{ passwordResetCount }}</span>
        </button>

        <button
          type="button"
          class="al-reset-btn"
          :disabled="!hasActiveFilters"
          @click="emit('reset')"
        >
          <RotateCcw :size="14" />
          Reset
        </button>
      </div>

      <span class="al-count-note">
        {{ filteredCount }} audit event{{ filteredCount === 1 ? '' : 's' }}
      </span>
    </div>

    <div v-if="loading" class="al-state al-loading" role="status" aria-live="polite">
      <div v-for="n in 5" :key="n" class="al-skeleton-row" />
      <p>Loading audit_logs collection...</p>
    </div>

    <div v-else-if="error" class="al-state al-error" role="alert">
      <AlertCircle :size="26" />
      <h3>Unable to load audit logs</h3>
      <p>{{ error }}</p>
      <button type="button" class="al-retry-btn" @click="emit('retry')">
        <RefreshCw :size="14" />
        Retry
      </button>
    </div>

    <div v-else-if="!filteredCount" class="al-state">
      <Clock :size="26" />
      <h3>{{ totalRecords ? 'No matching audit events' : 'No audit events recorded yet' }}</h3>
      <p>
        {{
          totalRecords
            ? 'Try adjusting your search query or resetting the active filters.'
            : 'Sensitive operations, role/status updates, security events, and exports will appear here.'
        }}
      </p>
      <button v-if="hasActiveFilters" type="button" class="al-retry-btn" @click="emit('reset')">
        <RotateCcw :size="14" />
        Reset filters
      </button>
    </div>

    <template v-else>
      <div class="al-table-wrap">
        <table class="al-table">
          <thead>
            <tr>
              <th>Timestamp &amp; ID</th>
              <th>Actor</th>
              <th>Category &amp; Action</th>
              <th>Target &amp; Changes</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in paged"
              :key="entry.id"
              class="al-row"
              tabindex="0"
              :aria-label="`Inspect audit event ${entry.event_id} (${entry.action})`"
              @click="emit('select', entry)"
              @keydown.enter.prevent="emit('select', entry)"
              @keydown.space.prevent="emit('select', entry)"
            >
              <td class="al-when" data-label="Timestamp &amp; ID">
                <strong>{{ formatDateTime(entry.timestamp) }}</strong>
                <small>{{ formatRelative(entry.timestamp) }} · {{ entry.event_id }}</small>
              </td>
              <td class="al-who" data-label="Actor">
                <div class="al-who-top">
                  <strong>{{ entry.actor_username }}</strong>
                  <span class="al-role-chip" :class="roleClass(entry.actor_role)">
                    {{ entry.actor_role }}
                  </span>
                </div>
                <small>
                  {{ entry.actor_id ? `Actor ID: ${entry.actor_id}` : 'Unauthenticated' }}
                  <template
                    v-if="
                      entry.new_values?.accountEmail &&
                      entry.new_values.accountEmail !== entry.actor_username
                    "
                  >
                    · {{ entry.new_values.accountEmail }}
                  </template>
                </small>
              </td>
              <td class="al-what" data-label="Category &amp; Action">
                <div class="al-what-head">
                  <span class="al-what-type">{{ entry.event_category }}</span>
                  <span
                    v-if="isPasswordResetAuditEvent(entry)"
                    class="al-reset-badge"
                  >
                    Password Reset
                  </span>
                </div>
                <div class="al-action-code">{{ entry.action }}</div>
              </td>
              <td class="al-where" data-label="Target &amp; Changes">
                <div class="al-target-line">
                  <span class="al-target-chip">{{ entry.target_type }}</span>
                  <span v-if="entry.target_id" class="al-where-route">{{ entry.target_id }}</span>
                </div>
                <p class="al-diff-preview">{{ summarizeDiff(entry) }}</p>
              </td>
              <td data-label="Status">
                <div class="al-status-stack">
                  <span class="al-pill" :class="statusClass(entry.status)">
                    <i /> {{ entry.status }}
                  </span>
                  <span
                    v-if="recordStatusMap[entry.id]?.status === 'verified'"
                    class="al-hash-chip is-ok"
                    title="SHA-256 digest and previous_hash link match"
                  >
                    <CheckCircle2 :size="11" /> Hash OK
                  </span>
                  <span
                    v-else-if="recordStatusMap[entry.id]?.status === 'mismatch'"
                    class="al-hash-chip is-bad"
                    :title="recordStatusMap[entry.id]?.reason"
                  >
                    <AlertTriangle :size="11" /> Mismatch
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="al-footer">
        <span>Showing {{ showingStart }} to {{ showingEnd }} of {{ filteredCount }} audit events</span>
        <div class="al-pagination">
          <button type="button" :disabled="currentPage <= 1" @click="emit('update:page', currentPage - 1)">
            Previous
          </button>
          <button
            v-for="p in pageCount"
            :key="p"
            type="button"
            :class="{ current: p === currentPage }"
            @click="emit('update:page', p)"
          >
            {{ p }}
          </button>
          <button type="button" :disabled="currentPage >= pageCount" @click="emit('update:page', currentPage + 1)">
            Next
          </button>
        </div>
      </footer>
    </template>
  </section>
</template>
