<script setup>
import { STATUS_META } from '~/utils/assignments-labels'

defineProps({
  pending: { type: Array, required: true }
})

const DAY = 86_400_000
const DATE_DEFAULT = { month: 'short', day: 'numeric', year: 'numeric' }
const DUE_FULL = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }

const fmt = (iso, opts = DATE_DEFAULT) =>
  iso ? new Date(iso).toLocaleDateString('en-US', opts) : '-'
const badgeMonth = (iso) => fmt(iso, { month: 'short' }).toUpperCase()
const badgeDay = (iso) => fmt(iso, { day: 'numeric' })
const statusClass = (status) =>
  `st-${String(status ?? '').toLowerCase().replace(/[^a-z]/g, '')}`

function dueText(iso) {
  const diff = new Date(iso).getTime() - Date.now()
  if (diff < 0) {
    const n = Math.max(1, Math.floor(-diff / DAY))
    return `${n} day${n === 1 ? '' : 's'} overdue`
  }
  const n = Math.max(1, Math.ceil(diff / DAY))
  return `${n} day${n === 1 ? '' : 's'} left`
}
</script>

<template>
  <section class="card">
    <div class="card-header">
      <h2>Upcoming Deadlines</h2>
      <span class="muted-small">{{ pending.length }} to do</span>
    </div>

    <p v-if="!pending.length" class="state-msg">No deadlines right now.</p>

    <div v-else class="deadline-list">
      <div
        v-for="d in pending"
        :key="d.id"
        class="deadline-item"
        :class="[STATUS_META[d.status]?.tone, statusClass(d.status)]"
      >
        <div class="date-badge" :class="[STATUS_META[d.status]?.tone, statusClass(d.status)]">
          <span class="date-month">{{ badgeMonth(d.dueDate) }}</span>
          <span class="date-day">{{ badgeDay(d.dueDate) }}</span>
        </div>

        <div class="deadline-info">
          <div class="deadline-title">{{ d.title }}</div>
          <div class="deadline-meta">{{ d.courseCode }} · {{ d.courseName }}</div>
          <div class="deadline-meta light">{{ fmt(d.dueDate, DUE_FULL) }}</div>
        </div>

        <div class="deadline-status">
          <span class="badge" :class="[STATUS_META[d.status]?.badge, statusClass(d.status)]">
            ● {{ STATUS_META[d.status]?.label }}
          </span>
          <div class="status-sub" :class="{ 'danger-text': d.status === 'overdue' }">
            {{ dueText(d.dueDate) }}
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.deadline-list { display: flex; flex-direction: column; gap: 12px; }
.date-badge {
  flex-shrink: 0;
  width: 48px;
  min-width: 48px;
  height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #eceefe;
  color: #0f172a;
  line-height: 1.1;
}
.date-badge.st-overdue {
  background: #fde8ea;
  color: #e5484d;
}
.date-badge.st-overdue .date-month {
  color: #e5484d;
}
.date-month { font-size: 10px; font-weight: 600; letter-spacing: 0.04em; white-space: nowrap; }
.date-day { font-size: 18px; font-weight: 700; white-space: nowrap; }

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
.badge.st-pending   { background: #eceefe; color: #0f172a; }
.badge.st-duesoon   { background: #fdf0d2; color: #b7791f; }
.badge.st-overdue   { background: #fde8ea; color: #e5484d; }
.badge.st-submitted { background: #d9f6e4; color: #1f9d63; }
.badge.st-graded    { background: #d9f6e4; color: #1f9d63; }

.status-sub { color: #64748b; }
.status-sub.danger-text { color: #e5484d; }
.state-msg { margin: 0 0 16px; font-size: 13.5px; color: #64748b; }

:root[data-theme="dark"] .date-badge {
  background: #232b45;
  color: #e8ecf4;
}
:root[data-theme="dark"] .date-badge.st-overdue {
  background: rgba(229, 72, 77, 0.18);
  color: #ff6b70;
}
:root[data-theme="dark"] .badge.st-pending {
  background: #232b45;
  color: #e8ecf4;
}
:root[data-theme="dark"] .status-sub,
:root[data-theme="dark"] .state-msg {
  color: #8f9bb3;
}
</style>
