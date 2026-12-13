<script setup>
import { computed, ref } from 'vue'
import { TrendingUp } from 'lucide-vue-next'
import { bucketTransactions, buildSmoothSplinePath, localDateKey } from '~/utils/transactions'

const props = defineProps({
  period: { type: String, required: true },
  users: { type: Array, required: true },
  transactions: { type: Array, required: true },
})

const hoveredUserIdx = ref(null)

const SVG_W = 560
const SVG_H = 196
const PAD_L = 36
const PAD_R = 20
const PAD_T = 22
const PAD_B = 30
const BASE_Y = SVG_H - PAD_B
const PLOT_W = SVG_W - PAD_L - PAD_R
const PLOT_H = BASE_Y - PAD_T

function userCreatedDate(u) {
  if (u?.createdAt) {
    const d = new Date(u.createdAt)
    if (!Number.isNaN(d.getTime())) return d
  }
  const numId = Number(u?.id)
  if (Number.isFinite(numId) && numId > 1_000_000_000_000) {
    const d = new Date(numId)
    if (!Number.isNaN(d.getTime())) return d
  }
  return null
}

const activeUsersCount = computed(() =>
  props.users.filter((u) => (u.status || 'Active') === 'Active').length
)

const userGrowthSeries = computed(() => {
  const now = new Date()
  const baseBuckets = bucketTransactions([], props.period, now)
  const list = props.users
  const datedUsers = list.map((u) => ({ user: u, date: userCreatedDate(u) }))

  let baseline = 0
  const increments = baseBuckets.map(() => 0)
  const undated = []

  if (props.period === 'Today') {
    const todayKey = localDateKey(now)
    for (const entry of datedUsers) {
      if (!entry.date) {
        undated.push(entry)
      } else if (localDateKey(entry.date) !== todayKey) {
        baseline += 1
      } else {
        const idx = Math.min(8, Math.max(0, Math.floor((entry.date.getHours() - 6) / 2)))
        increments[idx] += 1
      }
    }
  } else if (props.period === 'This Month') {
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startMs = todayMid - 31 * 86_400_000
    for (const entry of datedUsers) {
      if (!entry.date) {
        undated.push(entry)
        continue
      }
      const ms = new Date(entry.date.getFullYear(), entry.date.getMonth(), entry.date.getDate()).getTime()
      if (ms < startMs) {
        baseline += 1
      } else {
        const idx = Math.min(7, Math.max(0, Math.floor((ms - startMs) / (4 * 86_400_000))))
        increments[idx] += 1
      }
    }
  } else if (props.period === 'This Year') {
    const firstMonth = new Date(now.getFullYear(), now.getMonth() - 8, 1)
    for (const entry of datedUsers) {
      if (!entry.date) {
        undated.push(entry)
      } else if (entry.date < firstMonth) {
        baseline += 1
      } else {
        const idx = (entry.date.getFullYear() - firstMonth.getFullYear()) * 12 + (entry.date.getMonth() - firstMonth.getMonth())
        if (idx >= 0 && idx < baseBuckets.length) increments[idx] += 1
        else baseline += 1
      }
    }
  } else {
    const keys = baseBuckets.map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i))
      return localDateKey(d)
    })
    for (const entry of datedUsers) {
      if (!entry.date) {
        undated.push(entry)
        continue
      }
      const idx = keys.indexOf(localDateKey(entry.date))
      if (idx === -1) baseline += 1
      else increments[idx] += 1
    }
  }

  // Spread legacy/undated user records chronologically from bucket 1..N-1 so the curve starts from 0
  if (undated.length) {
    const bucketCount = baseBuckets.length
    undated.forEach((_, idx) => {
      const slot = bucketCount <= 1
        ? 0
        : Math.min(bucketCount - 1, 1 + Math.floor((idx * (bucketCount - 1)) / undated.length))
      increments[slot] += 1
    })
  }

  let running = baseline
  const totals = baseBuckets.map((b, i) => {
    running += increments[i]
    return { label: b.label, value: running, added: increments[i], idx: i }
  })

  const addedInPeriod = increments.reduce((s, n) => s + n, 0)
  const rawMax = Math.max(5, running, list.length)
  const maxVal = rawMax <= 5 ? 5 : Math.ceil(rawMax / 5) * 5
  const tickValues = maxVal === 5
    ? [5, 4, 3, 2, 1, 0]
    : [5, 4, 3, 2, 1, 0].map((m) => Math.round((maxVal / 5) * m))
  const ticks = tickValues.map((val) => ({
    value: val,
    y: BASE_Y - (val / maxVal) * PLOT_H,
  }))

  const denom = Math.max(1, totals.length - 1)
  const pts = totals.map((item, idx) => ({
    ...item,
    x: PAD_L + (idx / denom) * PLOT_W,
    y: BASE_Y - (item.value / maxVal) * PLOT_H,
  }))
  const path = buildSmoothSplinePath(pts, PAD_T, BASE_Y)
  const last = pts[pts.length - 1] ?? { x: SVG_W - PAD_R, y: BASE_Y }
  const first = pts[0] ?? { x: PAD_L, y: BASE_Y }
  const area = path ? `${path} L ${last.x.toFixed(1)} ${BASE_Y} L ${first.x.toFixed(1)} ${BASE_Y} Z` : ''
  const growthLabel = addedInPeriod > 0
    ? `+${addedInPeriod} new`
    : `${activeUsersCount.value} active`

  return { pts, ticks, path, area, growthLabel }
})

const activeUserPoint = computed(() => {
  const pts = userGrowthSeries.value.pts
  const idx = hoveredUserIdx.value != null ? hoveredUserIdx.value : Math.max(0, pts.length - 1)
  return pts[idx] ?? pts[0] ?? null
})

const userTooltipBox = computed(() => {
  const pt = activeUserPoint.value
  if (!pt) return null
  const w = 116
  const h = 40
  const gap = 12
  const placeLeft = pt.x - gap - w >= PAD_L
  const x = placeLeft ? pt.x - gap - w : pt.x + gap
  const y = Math.min(Math.max(6, pt.y - h / 2), BASE_Y - h - 6)
  const midY = y + h / 2
  const pointerPoints = placeLeft
    ? `${x + w},${midY - 5} ${x + w + 6},${midY} ${x + w},${midY + 5}`
    : `${x},${midY - 5} ${x - 6},${midY} ${x},${midY + 5}`
  return { x, y, w, h, pointerPoints }
})

const buckets = computed(() => bucketTransactions(props.transactions, props.period))
const totalPeriodTx = computed(() => buckets.value.reduce((sum, b) => sum + b.count, 0))
const totalPeriodSteps = computed(() => buckets.value.reduce((sum, b) => sum + b.activities, 0))

const barSeries = computed(() => {
  const list = buckets.value
  const maxCount = Math.max(1, ...list.map((b) => b.count))
  return list.map((b) => ({
    label: b.label,
    count: b.count,
    activities: b.activities,
    heightPct: b.count > 0 ? Math.max(14, Math.round((b.count / maxCount) * 92)) : 4,
  }))
})
</script>

<template>
  <div class="admin-bottom-grid">
    <section class="admin-panel user-chart-panel">
      <div class="chart-summary">
        <h3>User growth</h3>
        <strong>{{ users.length }} user{{ users.length === 1 ? '' : 's' }}</strong>
        <p><b class="positive"><TrendingUp :size="12" /> {{ userGrowthSeries.growthLabel }}</b> across {{ period.toLowerCase() }}</p>
      </div>

      <div class="logs-graph-wrap user-analytics-wrap" @mouseleave="hoveredUserIdx = null">
        <svg
          :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
          class="logs-spline-svg"
          role="img"
          :aria-label="`User growth analytics graph for ${period}`"
        >
          <defs>
            <linearGradient id="userNavyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style="stop-color: var(--chart-grad-top, #93c5fd); stop-opacity: var(--chart-grad-top-op, 0.45)" />
              <stop offset="55%" style="stop-color: var(--chart-grad-mid, #c7d2fe); stop-opacity: var(--chart-grad-mid-op, 0.22)" />
              <stop offset="100%" style="stop-color: var(--chart-grad-bot, #ffffff); stop-opacity: 0" />
            </linearGradient>
          </defs>

          <g class="logs-hgrid">
            <template v-for="tick in userGrowthSeries.ticks" :key="`uhg-${tick.value}`">
              <line
                :x1="PAD_L"
                :y1="tick.y"
                :x2="SVG_W - PAD_R"
                :y2="tick.y"
                :class="{ 'is-base': tick.value === 0 }"
              />
              <text
                :x="PAD_L - 10"
                :y="tick.y + 4"
                text-anchor="end"
              >
                {{ tick.value }}
              </text>
            </template>
          </g>

          <path v-if="userGrowthSeries.area" :d="userGrowthSeries.area" fill="url(#userNavyFill)" />
          <path
            v-if="userGrowthSeries.path"
            :d="userGrowthSeries.path"
            class="logs-spline-line"
            fill="none"
            stroke="#0f172a"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <g v-if="activeUserPoint && userTooltipBox" class="logs-tooltip-group">
            <line
              :x1="activeUserPoint.x"
              :y1="activeUserPoint.y"
              :x2="activeUserPoint.x"
              :y2="BASE_Y"
              class="logs-drop-line"
            />
            <circle :cx="activeUserPoint.x" :cy="activeUserPoint.y" r="4.5" class="logs-active-dot" />
            <polygon :points="userTooltipBox.pointerPoints" class="logs-tooltip-box" />
            <rect
              :x="userTooltipBox.x"
              :y="userTooltipBox.y"
              :width="userTooltipBox.w"
              :height="userTooltipBox.h"
              rx="8"
              class="logs-tooltip-box"
            />
            <text
              :x="userTooltipBox.x + userTooltipBox.w / 2"
              :y="userTooltipBox.y + 16"
              text-anchor="middle"
              class="logs-tooltip-title"
            >
              {{ activeUserPoint.value }} user{{ activeUserPoint.value === 1 ? '' : 's' }}
            </text>
            <text
              :x="userTooltipBox.x + userTooltipBox.w / 2"
              :y="userTooltipBox.y + 30"
              text-anchor="middle"
              class="logs-tooltip-sub"
            >
              {{ activeUserPoint.added > 0 ? `+${activeUserPoint.added} new` : 'Total' }} · {{ activeUserPoint.label }}
            </text>
          </g>

          <g class="logs-xlabels">
            <text
              v-for="pt in userGrowthSeries.pts"
              :key="`ux-${pt.idx}`"
              :x="pt.x"
              :y="SVG_H - 8"
              text-anchor="middle"
              :class="{ 'is-active': activeUserPoint && activeUserPoint.idx === pt.idx }"
            >
              {{ pt.label }}
            </text>
          </g>

          <g>
            <rect
              v-for="pt in userGrowthSeries.pts"
              :key="`uhit-${pt.idx}`"
              :x="pt.x - PLOT_W / (Math.max(1, userGrowthSeries.pts.length - 1) * 2)"
              :y="PAD_T - 8"
              :width="PLOT_W / Math.max(1, userGrowthSeries.pts.length - 1)"
              :height="PLOT_H + 30"
              fill="transparent"
              class="logs-hit-zone"
              tabindex="0"
              :aria-label="`${pt.label}: ${pt.value} users`"
              @mouseenter="hoveredUserIdx = pt.idx"
              @focus="hoveredUserIdx = pt.idx"
              @click="hoveredUserIdx = pt.idx"
            />
          </g>
        </svg>
      </div>
    </section>

    <section class="admin-panel activity-panel">
      <div class="chart-summary">
        <h3>Activity trends</h3>
        <strong>{{ totalPeriodSteps }} step{{ totalPeriodSteps === 1 ? '' : 's' }}</strong>
        <p>From {{ totalPeriodTx }} transactions ({{ period }})</p>
      </div>
      <div class="activity-chart-wrap" aria-label="Activity trends bar chart">
        <div
          class="activity-chart"
          :style="{ gridTemplateColumns: `repeat(${Math.max(1, barSeries.length)}, 1fr)` }"
        >
          <div
            v-for="bar in barSeries"
            :key="bar.label"
            class="activity-column"
            :title="`${bar.label}: ${bar.count} transactions · ${bar.activities} steps`"
          >
            <div class="activity-bar" :style="{ height: `${bar.heightPct}%` }" />
          </div>
        </div>
        <div
          class="activity-labels"
          :style="{ gridTemplateColumns: `repeat(${Math.max(1, barSeries.length)}, 1fr)` }"
        >
          <span v-for="bar in barSeries" :key="bar.label">{{ bar.label }}</span>
        </div>
      </div>
    </section>
  </div>
</template>
