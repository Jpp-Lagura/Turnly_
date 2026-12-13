<script setup>
import { computed, ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { bucketTransactions, buildSmoothSplinePath } from '~/utils/transactions'

const props = defineProps({
  roleFilter: { type: String, required: true },
  roles: { type: Array, required: true },
  period: { type: String, required: true },
  transactions: { type: Array, required: true },
})

const emit = defineEmits(['update:roleFilter'])

const typeFilter = ref('All')
const hoveredIdx = ref(null)

const SVG_W = 760
const SVG_H = 228
const PAD_L = 42
const PAD_R = 24
const PAD_T = 26
const PAD_B = 34
const BASE_Y = SVG_H - PAD_B
const PLOT_W = SVG_W - PAD_L - PAD_R
const PLOT_H = BASE_Y - PAD_T

const typeOptions = computed(() => [
  'All',
  ...new Set(props.transactions.map((t) => t.type).filter(Boolean)),
])

const scopedTransactions = computed(() =>
  props.transactions.filter((t) => {
    const matchRole =
      props.roleFilter === 'All' ||
      String(t.actorRole || 'User').toLowerCase() === props.roleFilter.toLowerCase()
    const matchType = typeFilter.value === 'All' || t.type === typeFilter.value
    return matchRole && matchType
  })
)

const buckets = computed(() => bucketTransactions(scopedTransactions.value, props.period))

const totalEvents = computed(() => buckets.value.reduce((sum, b) => sum + b.count, 0))
const totalActivities = computed(() => buckets.value.reduce((sum, b) => sum + b.activities, 0))

const yMax = computed(() => {
  const maxVal = Math.max(0, ...buckets.value.map((b) => b.count))
  if (maxVal <= 4) return 4
  if (maxVal <= 8) return 8
  if (maxVal <= 12) return 12
  return Math.ceil(maxVal / 4) * 4
})

const yTicks = computed(() => {
  const step = yMax.value / 4
  return [4, 3, 2, 1, 0].map((mult) => {
    const val = Math.round(step * mult)
    return {
      value: val,
      y: BASE_Y - (val / yMax.value) * PLOT_H,
    }
  })
})

const points = computed(() => {
  const list = buckets.value
  const denom = Math.max(1, list.length - 1)
  return list.map((b, i) => ({
    ...b,
    idx: i,
    x: PAD_L + (i / denom) * PLOT_W,
    y: BASE_Y - (b.count / yMax.value) * PLOT_H,
  }))
})

const linePath = computed(() => buildSmoothSplinePath(points.value, PAD_T, BASE_Y))
const areaPath = computed(() => {
  const pts = points.value
  if (!pts.length) return ''
  const last = pts[pts.length - 1]
  const first = pts[0]
  return `${linePath.value} L ${last.x.toFixed(1)} ${BASE_Y} L ${first.x.toFixed(1)} ${BASE_Y} Z`
})

const defaultActiveIdx = computed(() => {
  let best = points.value.length - 1
  let maxCount = -1
  for (const p of points.value) {
    if (p.count >= maxCount) {
      maxCount = p.count
      best = p.idx
    }
  }
  return Math.max(0, best)
})

const activePoint = computed(() => {
  const idx = hoveredIdx.value != null ? hoveredIdx.value : defaultActiveIdx.value
  return points.value[idx] ?? points.value[0] ?? null
})

const tooltipBox = computed(() => {
  const pt = activePoint.value
  if (!pt) return null
  const w = 122
  const h = 42
  const gap = 14
  const placeLeft = pt.x - gap - w >= PAD_L
  const x = placeLeft ? pt.x - gap - w : pt.x + gap
  const y = Math.min(Math.max(8, pt.y - h / 2), BASE_Y - h - 8)
  const midY = y + h / 2
  const pointerPoints = placeLeft
    ? `${x + w},${midY - 5} ${x + w + 6},${midY} ${x + w},${midY + 5}`
    : `${x},${midY - 5} ${x - 6},${midY} ${x},${midY + 5}`
  return { x, y, w, h, pointerPoints }
})
</script>

<template>
  <section class="admin-panel activity-logs-panel" aria-label="Transaction Graph">
    <div class="logs-head">
      <div>
        <h3>Transactions Analytics</h3>
        <p>{{ totalEvents }} transaction{{ totalEvents === 1 ? '' : 's' }} · {{ totalActivities }} logged steps ({{ period }})</p>
      </div>
      <div class="logs-head-filters">
        <label class="period-select logs-filter">
          <select v-model="typeFilter" aria-label="Filter graph by transaction type">
            <option v-for="tp in typeOptions" :key="tp" :value="tp">
              {{ tp === 'All' ? 'All types' : tp }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>
        <label class="period-select logs-filter">
          <select
            :value="roleFilter"
            aria-label="Filter graph by role"
            @change="emit('update:roleFilter', $event.target.value)"
          >
            <option v-for="role in roles" :key="role" :value="role">
              {{ role === 'All' ? 'All roles' : role }}
            </option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </div>

    <div class="logs-graph-wrap" @mouseleave="hoveredIdx = null">
      <svg
        :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
        class="logs-spline-svg"
        role="img"
        :aria-label="`Transactions analytics graph for ${period}`"
      >
        <defs>
          <linearGradient id="txNavyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color: var(--chart-grad-top, #93c5fd); stop-opacity: var(--chart-grad-top-op, 0.45)" />
            <stop offset="55%" style="stop-color: var(--chart-grad-mid, #c7d2fe); stop-opacity: var(--chart-grad-mid-op, 0.22)" />
            <stop offset="100%" style="stop-color: var(--chart-grad-bot, #ffffff); stop-opacity: 0" />
          </linearGradient>
        </defs>

        <!-- Clean horizontal baseline & Y labels -->
        <g class="logs-hgrid">
          <template v-for="tick in yTicks" :key="`hg-${tick.value}`">
            <line
              v-if="tick.value === 0"
              :x1="PAD_L"
              :y1="tick.y"
              :x2="SVG_W - PAD_R"
              :y2="tick.y"
              class="is-base"
            />
            <text
              :x="PAD_L - 12"
              :y="tick.y + 4"
              text-anchor="end"
            >
              {{ tick.value }}
            </text>
          </template>
        </g>

        <!-- Soft gradient area & crisp dark navy curve -->
        <path v-if="areaPath" :d="areaPath" fill="url(#txNavyFill)" />
        <path
          v-if="linePath"
          :d="linePath"
          class="logs-spline-line"
          fill="none"
          stroke="#0f172a"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <!-- Drop line from active point to X-axis + active dot + side dark pill -->
        <g v-if="activePoint && tooltipBox" class="logs-tooltip-group">
          <line
            :x1="activePoint.x"
            :y1="activePoint.y"
            :x2="activePoint.x"
            :y2="BASE_Y"
            class="logs-drop-line"
          />
          <circle :cx="activePoint.x" :cy="activePoint.y" r="4.5" class="logs-active-dot" />
          <polygon :points="tooltipBox.pointerPoints" class="logs-tooltip-box" />
          <rect
            :x="tooltipBox.x"
            :y="tooltipBox.y"
            :width="tooltipBox.w"
            :height="tooltipBox.h"
            rx="8"
            class="logs-tooltip-box"
          />
          <text
            :x="tooltipBox.x + tooltipBox.w / 2"
            :y="tooltipBox.y + 17"
            text-anchor="middle"
            class="logs-tooltip-title"
          >
            {{ activePoint.count }} transaction{{ activePoint.count === 1 ? '' : 's' }}
          </text>
          <text
            :x="tooltipBox.x + tooltipBox.w / 2"
            :y="tooltipBox.y + 32"
            text-anchor="middle"
            class="logs-tooltip-sub"
          >
            {{ activePoint.activities }} step{{ activePoint.activities === 1 ? '' : 's' }} · {{ activePoint.label }}
          </text>
        </g>

        <!-- X-axis date labels -->
        <g class="logs-xlabels">
          <text
            v-for="pt in points"
            :key="`xl-${pt.idx}`"
            :x="pt.x"
            :y="SVG_H - 10"
            text-anchor="middle"
            :class="{ 'is-active': activePoint && activePoint.idx === pt.idx }"
          >
            {{ pt.label }}
          </text>
        </g>

        <!-- Invisible interactive hover/focus/click hit zones -->
        <g>
          <rect
            v-for="pt in points"
            :key="`hit-${pt.idx}`"
            :x="pt.x - PLOT_W / (Math.max(1, points.length - 1) * 2)"
            :y="PAD_T - 10"
            :width="PLOT_W / Math.max(1, points.length - 1)"
            :height="PLOT_H + 34"
            fill="transparent"
            class="logs-hit-zone"
            tabindex="0"
            :aria-label="`${pt.label}: ${pt.count} transactions, ${pt.activities} steps`"
            @mouseenter="hoveredIdx = pt.idx"
            @focus="hoveredIdx = pt.idx"
            @click="hoveredIdx = pt.idx"
          />
        </g>
      </svg>
    </div>
  </section>
</template>
