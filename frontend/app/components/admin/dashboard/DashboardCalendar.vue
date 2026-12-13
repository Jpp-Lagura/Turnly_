<script setup>
import { computed, ref } from 'vue'
import { activityUnitsOf, localDateKey, txDateOf } from '~/utils/transactions'

const props = defineProps({
  transactions: { type: Array, required: true },
})

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const now = new Date()
const todayKey = localDateKey(now)
const calCursor = ref(new Date(now.getFullYear(), now.getMonth(), 1))
const selectedKey = ref(todayKey)

const calMonthLabel = computed(() =>
  calCursor.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
)

function shiftMonth(n) {
  const d = new Date(calCursor.value)
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  calCursor.value = d
}

const statsByDay = computed(() => {
  const map = new Map()
  for (const tx of props.transactions) {
    const d = txDateOf(tx)
    if (!d) continue
    const key = localDateKey(d)
    const entry = map.get(key) || { count: 0, steps: 0, hasFailed: false }
    entry.count += 1
    entry.steps += activityUnitsOf(tx)
    if (String(tx.status || '').toLowerCase() === 'failed') entry.hasFailed = true
    map.set(key, entry)
  }
  return map
})

const calCells = computed(() => {
  const y = calCursor.value.getFullYear()
  const m = calCursor.value.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7 // Monday-first
  const total = new Date(y, m + 1, 0).getDate()
  const cells = Array(offset).fill(null)

  for (let day = 1; day <= total; day += 1) {
    const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const dayStats = statsByDay.value.get(key) || null
    cells.push({
      day,
      key,
      today: key === todayKey,
      selected: key === selectedKey.value,
      activity: Boolean(dayStats && dayStats.count > 0),
      failed: Boolean(dayStats?.hasFailed),
      count: dayStats?.count || 0,
    })
  }
  return cells
})

const selectedSummary = computed(() => {
  const parts = selectedKey.value.split('-').map(Number)
  const label = parts.length === 3
    ? new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
    : selectedKey.value
  const stats = statsByDay.value.get(selectedKey.value) || { count: 0, steps: 0 }
  return { label, ...stats }
})
</script>

<template>
  <section class="admin-panel calendar-card" aria-label="Transaction calendar">
    <div class="cal-head">
      <h2>{{ calMonthLabel }}</h2>
      <div class="cal-nav">
        <button type="button" aria-label="Previous month" @click="shiftMonth(-1)">‹</button>
        <button type="button" aria-label="Next month" @click="shiftMonth(1)">›</button>
      </div>
    </div>

    <div class="cal-grid cal-weekdays">
      <span v-for="(w, i) in WEEKDAYS" :key="i">{{ w }}</span>
    </div>

    <div class="cal-grid">
      <template v-for="(c, i) in calCells" :key="i">
        <span v-if="!c" class="cal-cell" />
        <button
          v-else
          type="button"
          class="cal-cell has-day"
          :class="{
            today: c.today,
            activity: c.activity && !c.today,
            failed: c.failed && !c.today,
            selected: c.selected && !c.today,
          }"
          :title="`${c.key}: ${c.count} transaction${c.count === 1 ? '' : 's'}`"
          @click="selectedKey = c.key"
        >
          {{ c.day }}
        </button>
      </template>
    </div>

    <div class="cal-legend">
      <span><i class="cal-dot cal-dot-today" /> Today</span>
      <span><i class="cal-dot cal-dot-activity" /> Activity</span>
      <span><i class="cal-dot cal-dot-failed" /> Failed</span>
    </div>

    <div class="cal-foot">
      <span>
        <strong>{{ selectedSummary.label }}</strong> ·
        {{
          selectedSummary.count
            ? `${selectedSummary.count} tx · ${selectedSummary.steps} steps`
            : 'No activity'
        }}
      </span>
      <NuxtLink to="/admin/transactions">View logs →</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.calendar-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
}
.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.cal-head h2 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: #0f1222;
}
.cal-nav {
  display: flex;
  gap: 4px;
}
.cal-nav button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.cal-nav button:hover {
  background: #f1f2f9;
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  row-gap: 6px;
  text-align: center;
}
.cal-weekdays {
  margin-bottom: 4px;
  font-size: 10px;
  font-weight: 600;
  color: #94a3b8;
}
.cal-cell {
  width: 28px;
  height: 28px;
  margin: 0 auto;
  border: 1.5px solid transparent;
  padding: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font: 500 12px Inter, sans-serif;
  color: #334155;
}
.cal-cell.has-day {
  cursor: pointer;
}
.cal-cell.has-day:hover {
  background: #f4f5fa;
}
.cal-cell.activity {
  background: #eceefe;
  color: #1e293b;
  font-weight: 600;
}
.cal-cell.failed {
  background: #fde8ea;
  color: #e5484d;
  font-weight: 600;
}
.cal-cell.selected {
  border-color: #6366f1;
}
.cal-cell.today {
  background: #0f172a;
  color: #fff;
  font-weight: 700;
}

.cal-legend {
  display: flex;
  gap: 14px;
  margin-top: 14px;
  font-size: 11px;
  color: #64748b;
}
.cal-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 4px;
  border-radius: 50%;
}
.cal-dot-today { background: #0f172a; }
.cal-dot-activity { background: #6366f1; }
.cal-dot-failed { background: #e5484d; }

.cal-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid #eef0f5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: #64748b;
}
.cal-foot strong {
  color: #0f1222;
}
.cal-foot a {
  color: #0f172a;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
.cal-foot a:hover {
  text-decoration: underline;
}

:root[data-theme="dark"] .cal-head h2,
:root[data-theme="dark"] .cal-foot strong,
:root[data-theme="dark"] .cal-foot a {
  color: #e8ecf4;
}
:root[data-theme="dark"] .cal-nav button,
:root[data-theme="dark"] .cal-weekdays,
:root[data-theme="dark"] .cal-legend,
:root[data-theme="dark"] .cal-foot {
  color: #9aa6ba;
}
:root[data-theme="dark"] .cal-nav button:hover,
:root[data-theme="dark"] .cal-cell.has-day:hover {
  background: #232b45;
  color: #ffffff;
}
:root[data-theme="dark"] .cal-cell {
  color: #e2e8f0;
}
:root[data-theme="dark"] .cal-cell.activity {
  background: #283354;
  color: #c7d2fe;
}
:root[data-theme="dark"] .cal-cell.failed {
  background: rgba(229, 72, 77, 0.22);
  color: #fda4af;
}
:root[data-theme="dark"] .cal-cell.selected {
  border-color: #8f96f3;
}
:root[data-theme="dark"] .cal-cell.today,
:root[data-theme="dark"] .cal-cell.today:hover {
  background: #f1f3f9;
  color: #0d111a;
}
:root[data-theme="dark"] .cal-dot-today {
  background: #f1f3f9;
}
:root[data-theme="dark"] .cal-foot {
  border-top-color: #262e40;
}
</style>
