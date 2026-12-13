<script setup>
import { computed } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { STATUS_META, canSubmitAssignment, isLate } from '~/utils/assignments-labels'

const props = defineProps({
  tabs: { type: Array, required: true },
  activeTab: { type: String, required: true },
  filtered: { type: Array, required: true },
  totalRows: { type: Number, required: true },
  courseCount: { type: Number, required: true },
  term: { type: String, required: true }
})

const emit = defineEmits(['update:activeTab', 'submit', 'view'])

const selectedFilter = computed({
  get: () => props.activeTab,
  set: (val) => emit('update:activeTab', val)
})

const showCompleted = computed(() => props.activeTab === 'completed')

const DATE_DEFAULT = { month: 'short', day: 'numeric', year: 'numeric' }
const fmt = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', DATE_DEFAULT) : '-'
const statusClass = (status) =>
  `st-${String(status ?? '').toLowerCase().replace(/[^a-z]/g, '')}`
</script>

<template>
  <section class="card">
    <div class="card-header">
      <h2>Your Assignments</h2>
      <div class="filter-dropdown-wrap">
        <select
          v-model="selectedFilter"
          class="filter-dropdown"
          aria-label="Filter assignments by status"
        >
          <option v-for="t in tabs" :key="t.key" :value="t.key">
            {{ t.label }} · {{ t.count }}
          </option>
        </select>
        <ChevronDown :size="14" class="filter-dropdown-chevron" aria-hidden="true" />
      </div>
    </div>

    <div class="table-responsive">
      <table class="assignments-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Course</th>
            <th>Due Date</th>
            <th v-if="showCompleted">Submitted</th>
            <th>Status</th>
            <th>Grade</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="r in filtered" :key="r.id">
            <td class="title-cell">{{ r.title }}</td>
            <td>{{ r.courseCode }}</td>
            <td>{{ fmt(r.dueDate) }}</td>

            <td v-if="showCompleted">
              {{ fmt(r.submittedAt) }}
              <span v-if="isLate(r)" class="late-tag">Late</span>
            </td>

            <td>
              <span class="badge" :class="[STATUS_META[r.status]?.badge, statusClass(r.status)]">
                ● {{ STATUS_META[r.status]?.label || 'Pending' }}
              </span>
            </td>

            <td :class="{ 'grade-cell': r.grade !== null }">
              {{ r.grade !== null ? `${r.grade} / ${r.maxGrade}` : '—' }}
            </td>

            <td>
              <button
                v-if="canSubmitAssignment(r.status)"
                class="btn-submit"
                type="button"
                @click="emit('submit', r)"
              >
                {{ r.status === 'needs-revision' ? 'Resubmit' : 'Submit' }}
              </button>
              <button v-else class="btn-view" type="button" @click="emit('view', r)">
                View
              </button>
            </td>
          </tr>

          <tr v-if="!filtered.length">
            <td :colspan="showCompleted ? 7 : 6" class="empty-cell">
              No assignments in this tab.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="table-footer">
      {{ totalRows }} assignment{{ totalRows === 1 ? '' : 's' }} across
      {{ courseCount }} course{{ courseCount === 1 ? '' : 's' }} · {{ term }}
    </p>
  </section>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.badge.st-pending       { background: #eceefe; color: #0f172a; }
.badge.st-duesoon       { background: #fdf0d2; color: #b7791f; }
.badge.st-needsrevision { background: #fdf0d2; color: #b45309; }
.badge.st-overdue       { background: #fde8ea; color: #e5484d; }
.badge.st-submitted     { background: #d9f6e4; color: #1f9d63; }
.badge.st-late          { background: #fef3c7; color: #b45309; }
.badge.st-graded        { background: #d9f6e4; color: #1f9d63; }

.empty-cell { text-align: center; color: #94a3b8; }

.late-tag {
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  background: #fde3e2;
  color: #e5484d;
}

.table-footer {
  margin: 14px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.filter-dropdown-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.filter-dropdown {
  appearance: none;
  height: 34px;
  padding: 0 32px 0 12px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #f8fafc;
  color: #0f172a;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.filter-dropdown:focus {
  outline: 2px solid #5b63e6;
  outline-offset: 1px;
}

.filter-dropdown-chevron {
  position: absolute;
  right: 10px;
  color: #64748b;
  pointer-events: none;
}

:root[data-theme="dark"] .filter-dropdown {
  background: #1c2332;
  border-color: #262e40;
  color: #e8ecf4;
}

:root[data-theme="dark"] .filter-dropdown-chevron {
  color: #8f9bb3;
}

:root[data-theme="dark"] .badge.st-pending {
  background: #232b45;
  color: #e8ecf4;
}

:root[data-theme="dark"] .badge.st-needsrevision,
:root[data-theme="dark"] .badge.st-late {
  background: rgba(246, 173, 85, 0.16);
  color: #fcd34d;
}

:root[data-theme="dark"] .empty-cell,
:root[data-theme="dark"] .table-footer {
  color: #8f9bb3;
}
</style>
