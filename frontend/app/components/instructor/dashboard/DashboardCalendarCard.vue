<script setup>
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

defineProps({
  monthLabel: { type: String, required: true },
  today: { type: Object, required: true },
  activeYear: { type: Number, required: true },
  activeMonth: { type: Number, required: true },
  calendarCells: { type: Array, required: true },
  deadlines: { type: Array, required: true }
})

const emit = defineEmits(['prev', 'next'])
const dows = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
</script>

<template>
  <section class="tl-card tl-panel">
    <div class="tl-cal-head">
      {{ monthLabel }}
      <div class="tl-cal-nav">
        <button type="button" aria-label="Previous month" @click="emit('prev')"><ChevronLeft :size="14" /></button>
        <button type="button" aria-label="Next month" @click="emit('next')"><ChevronRight :size="14" /></button>
      </div>
    </div>
    <div class="tl-cal-grid">
      <span v-for="(d, i) in dows" :key="i" class="tl-dow">{{ d }}</span>
      <span v-for="(c, i) in calendarCells" :key="i">
        <span
          v-if="c"
          class="tl-day"
          :class="{
            'tl-today': activeYear === today.year && activeMonth === today.month && c === today.day,
            'tl-deadline': !(activeYear === today.year && activeMonth === today.month && c === today.day) && deadlines.includes(c)
          }"
        >{{ c }}</span>
      </span>
    </div>
    <div class="tl-legend" style="justify-content: space-between; align-items: center;">
      <div style="display: flex; gap: 14px;">
        <span><i /> Today</span><span><i /> Deadline</span>
      </div>
      <NuxtLink to="/instructor/calendar" style="color: var(--tl-ink); font-weight: 600; text-decoration: none;">
        Full calendar →
      </NuxtLink>
    </div>
  </section>
</template>
