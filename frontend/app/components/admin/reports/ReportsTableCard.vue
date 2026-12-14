<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronDown, Download, Search } from 'lucide-vue-next'
import { formatShortDateTime } from '~/utils/db'

const props = defineProps({
  activeTab: { type: String, required: true },
  courseRows: { type: Array, required: true },
  userRows: { type: Array, required: true },
  auditRows: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['update:activeTab', 'export'])

const search = ref('')
const sortBy = ref('default')

watch(() => props.activeTab, () => {
  search.value = ''
  sortBy.value = 'default'
})

const TABS = [
  { id: 'courses', label: 'Course Analytics' },
  { id: 'users', label: 'User Activity' },
  { id: 'audit', label: 'Security & Audit' },
]

const sortOptions = computed(() => {
  if (props.activeTab === 'users') {
    return [
      { value: 'default', label: 'Most active first' },
      { value: 'submissions', label: 'Most submissions' },
      { value: 'score', label: 'Highest avg score' },
      { value: 'name', label: 'Name (A–Z)' },
    ]
  }
  if (props.activeTab === 'audit') {
    return [
      { value: 'default', label: 'Highest event volume' },
      { value: 'issues', label: 'Most issues first' },
      { value: 'rate', label: 'Lowest success rate' },
    ]
  }
  return [
    { value: 'default', label: 'Course code (A–Z)' },
    { value: 'completion', label: 'Highest completion' },
    { value: 'score', label: 'Highest avg score' },
    { value: 'enrolled', label: 'Most enrolled' },
  ]
})

const filteredCourses = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = props.courseRows.filter((c) =>
    !q ||
    c.code.toLowerCase().includes(q) ||
    c.name.toLowerCase().includes(q) ||
    c.instructor.toLowerCase().includes(q)
  )
  return [...list].sort((a, b) => {
    if (sortBy.value === 'completion') return b.completionPct - a.completionPct
    if (sortBy.value === 'score') return (b.avgScorePct ?? -1) - (a.avgScorePct ?? -1)
    if (sortBy.value === 'enrolled') return b.enrolledCount - a.enrolledCount
    return a.code.localeCompare(b.code)
  })
})

const filteredUsers = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = props.userRows.filter((u) =>
    !q ||
    u.name.toLowerCase().includes(q) ||
    u.email.toLowerCase().includes(q) ||
    u.role.toLowerCase().includes(q)
  )
  return [...list].sort((a, b) => {
    if (sortBy.value === 'submissions') return b.submissionsCount - a.submissionsCount
    if (sortBy.value === 'score') return (b.avgScorePct ?? -1) - (a.avgScorePct ?? -1)
    if (sortBy.value === 'name') return a.name.localeCompare(b.name)
    return b.eventsCount - a.eventsCount
  })
})

const filteredAudit = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = props.auditRows.filter((a) => !q || a.type.toLowerCase().includes(q))
  return [...list].sort((a, b) => {
    if (sortBy.value === 'issues') return (b.failedCount + b.warningCount) - (a.failedCount + a.warningCount)
    if (sortBy.value === 'rate') return a.successRatePct - b.successRatePct
    return b.total - a.total
  })
})

function scoreBadgeClass(pct) {
  if (pct == null) return 'is-muted'
  if (pct >= 85) return 'is-green'
  if (pct >= 70) return 'is-indigo'
  return 'is-amber'
}
</script>

<template>
  <section class="rep-panel">
    <div class="rep-table-toolbar">
      <div class="rep-tabs" role="tablist" aria-label="Report categories">
        <button
          v-for="tab in TABS"
          :key="tab.id"
          type="button"
          role="tab"
          class="rep-tab"
          :class="{ 'is-active': activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="emit('update:activeTab', tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="rep-table-filters">
        <label class="rep-search">
          <Search :size="14" aria-hidden="true" />
          <input
            v-model="search"
            type="search"
            placeholder="Filter report rows..."
            aria-label="Filter report table"
          >
        </label>

        <label class="rep-select">
          <select v-model="sortBy" aria-label="Sort report rows">
            <option v-for="opt in sortOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>

        <button
          type="button"
          class="rep-tab-export"
          :disabled="loading"
          @click="emit('export', activeTab)"
        >
          <Download :size="14" />
          Export tab
        </button>
      </div>
    </div>

    <!-- Course Analytics Table -->
    <div v-if="activeTab === 'courses'" class="rep-table-wrap">
      <table class="rep-table">
        <thead>
          <tr>
            <th>Course</th>
            <th>Instructor</th>
            <th>Enrolled</th>
            <th>Assignments</th>
            <th>Submission Completion</th>
            <th>Avg Score</th>
            <th>Needs Review</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!filteredCourses.length" class="rep-empty-tr">
            <td colspan="7" class="rep-empty-row">No courses match your filters.</td>
          </tr>
          <tr v-for="row in filteredCourses" :key="row.id">
            <td class="rep-td-primary" data-label="Course">
              <div class="rep-course-top">
                <strong>{{ row.code }}</strong>
                <span class="rep-term-tag">{{ row.semester }} · Sec {{ row.section }}</span>
              </div>
              <div class="rep-course-name">{{ row.name }}</div>
            </td>
            <td data-label="Instructor">{{ row.instructor }}</td>
            <td data-label="Enrolled"><strong>{{ row.enrolledCount }}</strong></td>
            <td data-label="Assignments">{{ row.assignmentCount }}</td>
            <td data-label="Submission Completion">
              <div class="rep-progress">
                <div class="rep-progress-track">
                  <div class="rep-progress-fill" :style="{ width: `${row.completionPct}%` }" />
                </div>
                <span>{{ row.completionPct }}%</span>
              </div>
            </td>
            <td data-label="Avg Score">
              <span class="rep-badge" :class="scoreBadgeClass(row.avgScorePct)">
                {{ row.avgScorePct == null ? 'No grades' : `${row.avgScorePct}%` }}
              </span>
            </td>
            <td data-label="Needs Review">
              <span class="rep-count-pill" :class="row.pendingReviewCount > 0 ? 'is-amber' : 'is-muted'">
                {{ row.pendingReviewCount }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- User Activity Table -->
    <div v-else-if="activeTab === 'users'" class="rep-table-wrap">
      <table class="rep-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Status</th>
            <th>Submissions</th>
            <th>Avg Score</th>
            <th>Events</th>
            <th>Last Activity</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!filteredUsers.length" class="rep-empty-tr">
            <td colspan="7" class="rep-empty-row">No users match your filter.</td>
          </tr>
          <tr v-for="row in filteredUsers" :key="row.id">
            <td class="rep-td-primary" data-label="User">
              <div class="rep-user-cell">
                <strong>{{ row.name }}</strong>
                <small>{{ row.email }}</small>
              </div>
            </td>
            <td data-label="Role">
              <span
                class="rep-badge"
                :class="row.role === 'Instructor' ? 'is-green' : row.role === 'Admin' ? 'is-amber' : 'is-indigo'"
              >
                {{ row.role }}
              </span>
            </td>
            <td data-label="Status">
              <span class="rep-badge" :class="row.status === 'Inactive' ? 'is-muted' : 'is-green'">
                <i /> {{ row.status }}
              </span>
            </td>
            <td data-label="Submissions"><strong>{{ row.submissionsCount }}</strong></td>
            <td data-label="Avg Score">
              <span class="rep-badge" :class="scoreBadgeClass(row.avgScorePct)">
                {{ row.avgScorePct == null ? '—' : `${row.avgScorePct}%` }}
              </span>
            </td>
            <td data-label="Events">{{ row.eventsCount }} <span class="rep-bar-val"><span>({{ row.stepsCount }} steps)</span></span></td>
            <td data-label="Last Activity">{{ formatShortDateTime(row.lastActivity) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Security & Audit Table -->
    <div v-else class="rep-table-wrap">
      <table class="rep-table">
        <thead>
          <tr>
            <th>Event Type</th>
            <th>Total Events</th>
            <th>Success</th>
            <th>Failed / Warnings</th>
            <th>Success Rate</th>
            <th>Latest Event</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!filteredAudit.length" class="rep-empty-tr">
            <td colspan="6" class="rep-empty-row">No audit events recorded for this date window.</td>
          </tr>
          <tr v-for="row in filteredAudit" :key="row.type">
            <td class="rep-td-audit-head" data-label="Event Type"><span class="rep-term-tag">{{ row.type }}</span></td>
            <td data-label="Total Events"><strong>{{ row.total }}</strong></td>
            <td data-label="Success"><span class="rep-badge is-green">{{ row.successCount }}</span></td>
            <td data-label="Failed / Warnings">
              <span class="rep-badge" :class="row.failedCount + row.warningCount > 0 ? 'is-rose' : 'is-muted'">
                {{ row.failedCount }} failed · {{ row.warningCount }} warn
              </span>
            </td>
            <td data-label="Success Rate">
              <div class="rep-progress">
                <div class="rep-progress-track">
                  <div
                    class="rep-progress-fill"
                    :class="row.successRatePct >= 90 ? 'is-green' : row.successRatePct >= 70 ? 'is-amber' : 'is-rose'"
                    :style="{ width: `${row.successRatePct}%` }"
                  />
                </div>
                <span>{{ row.successRatePct }}%</span>
              </div>
            </td>
            <td data-label="Latest Event">{{ formatShortDateTime(row.latestTime) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
