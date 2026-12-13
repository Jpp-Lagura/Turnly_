<script setup>
const props = defineProps({
  pending: { type: Array, required: true }
})

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const calCursor = ref(new Date())
const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

const calMonthLabel = computed(() =>
  calCursor.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
)

function shiftMonth(n) {
  const d = new Date(calCursor.value)
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  calCursor.value = d
}

const deadlineKeys = computed(() => new Set(props.pending.map((d) => keyOf(new Date(d.dueDate)))))
const overdueKeys = computed(
  () => new Set(props.pending.filter((d) => d.status === 'overdue').map((d) => keyOf(new Date(d.dueDate))))
)

const calCells = computed(() => {
  const y = calCursor.value.getFullYear()
  const m = calCursor.value.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7 // Monday-first
  const total = new Date(y, m + 1, 0).getDate()
  const todayKey = keyOf(new Date())
  const cells = Array(offset).fill(null)
  for (let day = 1; day <= total; day++) {
    const key = `${y}-${m}-${day}`
    cells.push({
      day,
      today: key === todayKey,
      deadline: deadlineKeys.value.has(key),
      overdue: overdueKeys.value.has(key)
    })
  }
  return cells
})
</script>

<template>
  <section class="card calendar-card">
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
        <span v-if="!c" class="cal-cell"></span>
        <span
          v-else
          class="cal-cell has-day"
          :class="{ today: c.today, deadline: c.deadline, overdue: c.overdue }"
        >{{ c.day }}</span>
      </template>
    </div>

    <div class="cal-legend">
      <span><i class="cal-dot cal-dot-today"></i> Today</span>
      <span><i class="cal-dot cal-dot-deadline"></i> Deadline</span>
    </div>
  </section>
</template>

<style scoped>
.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.cal-head h2 { margin: 0; font-size: 14px; }
.cal-nav { display: flex; gap: 4px; }
.cal-nav button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}
.cal-nav button:hover { background: #f1f2f9; }

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  row-gap: 4px;
  text-align: center;
}
.cal-weekdays { margin-bottom: 4px; font-size: 10px; color: #94a3b8; }
.cal-cell {
  width: 28px;
  height: 28px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  color: #334155;
}
.cal-cell.deadline { background: #eceefe; font-weight: 600; }
.cal-cell.overdue { background: #fde8ea; color: #e5484d; }
.cal-cell.today { background: #0f172a; color: #fff; font-weight: 700; }

.cal-legend {
  display: flex;
  gap: 14px;
  margin-top: 12px;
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
.cal-dot-deadline { background: #6366f1; }

:root[data-theme="dark"] .cal-nav button:hover {
  background: #1c2332;
}
:root[data-theme="dark"] .cal-cell {
  color: #b4bccd;
}
:root[data-theme="dark"] .cal-cell.deadline {
  background: #232b45;
  color: #e8ecf4;
}
:root[data-theme="dark"] .cal-cell.overdue {
  background: rgba(229, 72, 77, 0.2);
  color: #ff6b70;
}
:root[data-theme="dark"] .cal-cell.today,
:root[data-theme="dark"] .cal-dot-today {
  background: #f1f3f9;
  color: #0d111a;
}
:root[data-theme="dark"] .cal-legend,
:root[data-theme="dark"] .cal-weekdays {
  color: #8f9bb3;
}
</style>
