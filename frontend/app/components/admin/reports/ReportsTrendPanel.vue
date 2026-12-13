<script setup>
import { computed, ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { buildSmoothSplinePath } from '~/utils/transactions'

const props = defineProps({
  series: { type: Array, required: true },
  period: { type: String, required: true },
  periods: { type: Array, required: true },
})

const emit = defineEmits(['update:period'])

const hoveredIdx = ref(null)
const activeSeries = ref('both') // 'both' | 'submissions' | 'transactions'

const SVG_W = 760
const SVG_H = 236
const PAD_L = 40
const PAD_R = 24
const PAD_T = 26
const PAD_B = 34
const BASE_Y = SVG_H - PAD_B
const PLOT_W = SVG_W - PAD_L - PAD_R
const PLOT_H = BASE_Y - PAD_T

const showSubmissions = computed(() => activeSeries.value !== 'transactions')
const showTransactions = computed(() => activeSeries.value !== 'submissions')

const yMax = computed(() => {
  const vals = props.series.flatMap((d) => {
    const out = []
    if (showSubmissions.value) out.push(d.submissions)
    if (showTransactions.value) out.push(d.transactions)
    return out
  })
  const peak = Math.max(0, ...vals)
  if (peak <= 4) return 4
  if (peak <= 8) return 8
  if (peak <= 12) return 12
  return Math.ceil(peak / 4) * 4
})

const yTicks = computed(() => {
  const step = yMax.value / 4
  return [4, 3, 2, 1, 0].map((m) => {
    const value = Math.round(step * m)
    return { value, y: BASE_Y - (value / yMax.value) * PLOT_H }
  })
})

const points = computed(() => {
  const denom = Math.max(1, props.series.length - 1)
  return props.series.map((d, i) => ({
    ...d,
    x: PAD_L + (i / denom) * PLOT_W,
    subY: BASE_Y - (d.submissions / yMax.value) * PLOT_H,
    txY: BASE_Y - (d.transactions / yMax.value) * PLOT_H,
  }))
})

const txLine = computed(() =>
  buildSmoothSplinePath(points.value.map((p) => ({ x: p.x, y: p.txY })), PAD_T, BASE_Y)
)
const txArea = computed(() => {
  if (!points.value.length || !txLine.value) return ''
  const first = points.value[0]
  const last = points.value[points.value.length - 1]
  return `${txLine.value} L ${last.x.toFixed(1)} ${BASE_Y} L ${first.x.toFixed(1)} ${BASE_Y} Z`
})

const subLine = computed(() =>
  buildSmoothSplinePath(points.value.map((p) => ({ x: p.x, y: p.subY })), PAD_T, BASE_Y)
)
const subArea = computed(() => {
  if (!points.value.length || !subLine.value) return ''
  const first = points.value[0]
  const last = points.value[points.value.length - 1]
  return `${subLine.value} L ${last.x.toFixed(1)} ${BASE_Y} L ${first.x.toFixed(1)} ${BASE_Y} Z`
})

const totalSubmissions = computed(() => props.series.reduce((s, d) => s + d.submissions, 0))
const totalTransactions = computed(() => props.series.reduce((s, d) => s + d.transactions, 0))

const defaultIdx = computed(() => {
  let best = Math.max(0, points.value.length - 1)
  let top = -1
  for (const p of points.value) {
    const score = (showSubmissions.value ? p.submissions : 0) + (showTransactions.value ? p.transactions : 0)
    if (score >= top) {
      top = score
      best = p.idx
    }
  }
  return best
})

const activePoint = computed(() => {
  const idx = hoveredIdx.value != null ? hoveredIdx.value : defaultIdx.value
  return points.value[idx] ?? points.value[0] ?? null
})

const tooltipBox = computed(() => {
  const pt = activePoint.value
  if (!pt) return null
  const anchorY = showTransactions.value ? pt.txY : pt.subY
  const w = 138
  const h = 44
  const gap = 14
  const placeLeft = pt.x - gap - w >= PAD_L
  const x = placeLeft ? pt.x - gap - w : pt.x + gap
  const y = Math.min(Math.max(8, anchorY - h / 2), BASE_Y - h - 8)
  const midY = y + h / 2
  const pointerPoints = placeLeft
    ? `${x + w},${midY - 5} ${x + w + 6},${midY} ${x + w},${midY + 5}`
    : `${x},${midY - 5} ${x - 6},${midY} ${x},${midY + 5}`
  return { x, y, w, h, pointerPoints }
})
</script>

<template>
  <section class="rep-panel" aria-label="Submission and platform trend chart">
    <div class="rep-panel-head">
      <div>
        <h2 class="rep-panel-title">Engagement &amp; Activity Trends</h2>
        <p class="rep-panel-sub">
          {{ totalSubmissions }} submission{{ totalSubmissions === 1 ? '' : 's' }} · {{ totalTransactions }} transaction{{ totalTransactions === 1 ? '' : 's' }} ({{ period }})
        </p>
      </div>

      <div class="rep-controls">
        <div class="rep-series-group" role="group" aria-label="Chart series visibility">
          <button
            v-for="opt in [
              { id: 'both', label: 'Combined' },
              { id: 'submissions', label: 'Submissions' },
              { id: 'transactions', label: 'Transactions' },
            ]"
            :key="opt.id"
            type="button"
            class="rep-series-btn"
            :class="{ 'is-active': activeSeries === opt.id }"
            @click="activeSeries = opt.id"
          >
            {{ opt.label }}
          </button>
        </div>

        <label class="rep-select">
          <select :value="period" aria-label="Reporting window" @change="emit('update:period', $event.target.value)">
            <option v-for="item in periods" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </div>

    <div class="rep-chart-wrap" @mouseleave="hoveredIdx = null">
      <svg
        :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
        class="reports-svg"
        role="img"
        :aria-label="`Submissions and platform activity trend for ${period}`"
      >
        <defs>
          <linearGradient id="repTxFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color: var(--rep-tx-top, #6366f1); stop-opacity: 0.28" />
            <stop offset="100%" style="stop-color: var(--rep-bot, #ffffff); stop-opacity: 0" />
          </linearGradient>
          <linearGradient id="repSubFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color: var(--rep-sub-top, #10b981); stop-opacity: 0.24" />
            <stop offset="100%" style="stop-color: var(--rep-bot, #ffffff); stop-opacity: 0" />
          </linearGradient>
        </defs>

        <g class="rep-hgrid">
          <template v-for="tick in yTicks" :key="`y-${tick.value}`">
            <line
              :x1="PAD_L"
              :y1="tick.y"
              :x2="SVG_W - PAD_R"
              :y2="tick.y"
              :class="{ 'is-base': tick.value === 0 }"
            />
            <text :x="PAD_L - 10" :y="tick.y + 4" text-anchor="end">{{ tick.value }}</text>
          </template>
        </g>

        <template v-if="showTransactions">
          <path v-if="txArea" :d="txArea" fill="url(#repTxFill)" />
          <path
            v-if="txLine"
            :d="txLine"
            class="rep-tx-line"
            fill="none"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </template>

        <template v-if="showSubmissions">
          <path v-if="subArea" :d="subArea" fill="url(#repSubFill)" />
          <path
            v-if="subLine"
            :d="subLine"
            class="rep-sub-line"
            fill="none"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </template>

        <g v-if="activePoint && tooltipBox">
          <line :x1="activePoint.x" :y1="PAD_T" :x2="activePoint.x" :y2="BASE_Y" class="rep-drop-line" />
          <circle v-if="showTransactions" :cx="activePoint.x" :cy="activePoint.txY" r="4.5" class="rep-dot-tx" />
          <circle v-if="showSubmissions" :cx="activePoint.x" :cy="activePoint.subY" r="4.5" class="rep-dot-sub" />
          <polygon :points="tooltipBox.pointerPoints" class="rep-tooltip-box" />
          <rect :x="tooltipBox.x" :y="tooltipBox.y" :width="tooltipBox.w" :height="tooltipBox.h" rx="8" class="rep-tooltip-box" />
          <text :x="tooltipBox.x + tooltipBox.w / 2" :y="tooltipBox.y + 17" text-anchor="middle" class="rep-tooltip-title">
            {{ activePoint.label }}
          </text>
          <text :x="tooltipBox.x + tooltipBox.w / 2" :y="tooltipBox.y + 33" text-anchor="middle" class="rep-tooltip-sub">
            {{ activePoint.submissions }} sub · {{ activePoint.transactions }} tx
          </text>
        </g>

        <g class="rep-xlabels">
          <text
            v-for="pt in points"
            :key="`x-${pt.idx}`"
            :x="pt.x"
            :y="SVG_H - 10"
            text-anchor="middle"
            :class="{ 'is-active': activePoint && activePoint.idx === pt.idx }"
          >
            {{ pt.label }}
          </text>
        </g>

        <g>
          <rect
            v-for="pt in points"
            :key="`hit-${pt.idx}`"
            :x="pt.x - PLOT_W / (Math.max(1, points.length - 1) * 2)"
            :y="PAD_T - 8"
            :width="PLOT_W / Math.max(1, points.length - 1)"
            :height="PLOT_H + 34"
            fill="transparent"
            class="rep-hit-zone"
            tabindex="0"
            :aria-label="`${pt.label}: ${pt.submissions} submissions, ${pt.transactions} transactions`"
            @mouseenter="hoveredIdx = pt.idx"
            @focus="hoveredIdx = pt.idx"
            @click="hoveredIdx = pt.idx"
          />
        </g>
      </svg>
    </div>

    <div class="rep-legend">
      <span v-if="showTransactions" class="rep-legend-item">
        <i class="rep-legend-dot is-tx" />
        Platform transactions
      </span>
      <span v-if="showSubmissions" class="rep-legend-item">
        <i class="rep-legend-dot is-sub" />
        Student submissions
      </span>
    </div>
  </section>
</template>
