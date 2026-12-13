<script setup>
import { TrendingUp, Users, X } from 'lucide-vue-next'

const props = defineProps({
  trendDays: { type: Array, required: true },
  topUsers: { type: Array, required: true },
  activeUserFilter: { type: String, default: 'all' },
  selectedDayKey: { type: String, default: '' },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['filter-user', 'filter-day'])

function barHeight(count, max) {
  if (!max || !count) return '8%'
  return `${Math.max(14, Math.round((count / max) * 100))}%`
}

function initialsOf(username) {
  const clean = String(username || '').trim()
  if (!clean) return '?'
  const parts = clean.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return clean.slice(0, 2).toUpperCase()
}

function roleTone(role) {
  const r = String(role || '').toLowerCase()
  if (r.includes('admin')) return 'is-admin'
  if (r.includes('instructor')) return 'is-instructor'
  return 'is-student'
}
</script>

<template>
  <section class="tx-insights" aria-label="Activity trends and most active users">
    <article class="tx-insight-card">
      <header class="tx-insight-head">
        <div class="tx-insight-title">
          <TrendingUp :size="15" aria-hidden="true" />
          <h2>7-Day Activity Volume</h2>
        </div>
        <div class="tx-insight-meta">
          <button
            v-if="selectedDayKey"
            type="button"
            class="tx-insight-clear"
            @click="emit('filter-day', '')"
          >
            <span>Day filter on</span>
            <X :size="12" aria-hidden="true" />
          </button>
          <span v-else class="tx-insight-sub">Click a bar to filter by day</span>
        </div>
      </header>

      <div v-if="loading" class="tx-insight-skeleton" aria-hidden="true" />
      <div v-else class="tx-trend-bars" role="group" aria-label="Filter activities by day over the last 7 days">
        <button
          v-for="day in trendDays"
          :key="day.key"
          type="button"
          class="tx-trend-col tx-trend-btn"
          :class="{
            'is-selected': selectedDayKey === day.key,
            'is-dimmed': Boolean(selectedDayKey) && selectedDayKey !== day.key,
          }"
          :aria-pressed="selectedDayKey === day.key"
          :aria-label="`${day.fullLabel}${day.isToday ? ' (Today)' : ''}: ${day.count} ${day.count === 1 ? 'activity' : 'activities'}. Click to ${selectedDayKey === day.key ? 'clear day filter' : 'filter to this date'}`"
          :title="`${day.fullLabel}: ${day.count} ${day.count === 1 ? 'activity' : 'activities'}`"
          @click="emit('filter-day', selectedDayKey === day.key ? '' : day.key)"
        >
          <span class="tx-trend-count">{{ day.count }}</span>
          <span class="tx-trend-track" aria-hidden="true">
            <span
              class="tx-trend-bar"
              :class="{
                'is-zero': day.count === 0,
                'is-today': day.isToday,
                'is-selected': selectedDayKey === day.key,
              }"
              :style="{ height: barHeight(day.count, day.max) }"
            />
          </span>
          <span class="tx-trend-label" :class="{ 'is-today': day.isToday }">
            {{ day.isToday ? 'Today' : day.label }}
          </span>
        </button>
      </div>
    </article>

    <article class="tx-insight-card">
      <header class="tx-insight-head">
        <div class="tx-insight-title">
          <Users :size="15" aria-hidden="true" />
          <h2>Most Active Users</h2>
        </div>
        <div class="tx-insight-meta">
          <button
            v-if="activeUserFilter !== 'all'"
            type="button"
            class="tx-insight-clear"
            @click="emit('filter-user', 'all')"
          >
            <span>{{ activeUserFilter }}</span>
            <X :size="12" aria-hidden="true" />
          </button>
          <span v-else class="tx-insight-sub">Click a user to filter</span>
        </div>
      </header>

      <div v-if="loading" class="tx-insight-skeleton" aria-hidden="true" />
      <div v-else-if="!topUsers.length" class="tx-insight-empty">
        No recorded user activity yet.
      </div>
      <ul v-else class="tx-top-users">
        <li v-for="u in topUsers" :key="u.key">
          <button
            type="button"
            class="tx-top-user-btn"
            :class="{ 'is-active': activeUserFilter === u.username }"
            :aria-pressed="activeUserFilter === u.username"
            @click="emit('filter-user', activeUserFilter === u.username ? 'all' : u.username)"
          >
            <div class="tx-top-user-row">
              <div class="tx-top-user-meta">
                <span class="tx-user-avatar" :class="roleTone(u.role)" aria-hidden="true">
                  {{ initialsOf(u.username) }}
                </span>
                <strong>{{ u.username }}</strong>
                <span class="tx-role-mini" :class="roleTone(u.role)">{{ u.role }}</span>
              </div>
              <div class="tx-top-user-right">
                <span class="tx-top-user-share">{{ u.sharePct }}%</span>
                <span class="tx-top-user-count">{{ u.count }}</span>
              </div>
            </div>
            <div class="tx-top-user-track" aria-hidden="true">
              <div class="tx-top-user-fill" :style="{ width: `${u.pct}%` }" />
            </div>
          </button>
        </li>
      </ul>
    </article>
  </section>
</template>
