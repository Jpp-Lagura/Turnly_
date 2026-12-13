<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-vue-next'

const props = defineProps({
  headingLabel: { type: String, required: true },
  view: { type: String, required: true },
  viewMenuOpen: { type: Boolean, required: true },
  calendarCells: { type: Array, required: true },
  timezoneLabel: { type: String, required: true }
})

const emit = defineEmits([
  'prev',
  'next',
  'today',
  'select-date',
  'select-item',
  'set-view',
  'toggle-view-menu',
  'close-view-menu'
])

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const viewRoot = ref(null)

function onDocClick(e) {
  if (viewRoot.value && !viewRoot.value.contains(e.target)) {
    emit('close-view-menu')
  }
}

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <section class="tl-card tl-cal-main">
    <div class="tl-cal-top">
      <div class="tl-cal-title-row">
        <h2>{{ headingLabel }}</h2>
      </div>

      <div class="tl-cal-controls">
        <div class="tl-cal-arrows">
          <button type="button" class="tl-btn tl-btn-icon" aria-label="Previous period" @click="emit('prev')">
            <ArrowLeft :size="14" />
          </button>
          <button type="button" class="tl-btn" @click="emit('today')">Today</button>
          <button type="button" class="tl-btn tl-btn-icon" aria-label="Next period" @click="emit('next')">
            <ArrowRight :size="14" />
          </button>
        </div>

        <div ref="viewRoot" class="tl-view-wrap">
          <button
            type="button"
            class="tl-view-btn"
            :aria-expanded="viewMenuOpen"
            @click="emit('toggle-view-menu')"
          >
            {{ view === 'week' ? 'Week' : 'Month' }}
            <ChevronDown :size="12" />
          </button>
          <ul v-if="viewMenuOpen" class="tl-menu" role="menu">
            <li>
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="view === 'month'"
                :class="{ 'tl-on': view === 'month' }"
                @click="emit('set-view', 'month')"
              >
                Month
              </button>
            </li>
            <li>
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="view === 'week'"
                :class="{ 'tl-on': view === 'week' }"
                @click="emit('set-view', 'week')"
              >
                Week
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div class="tl-cal-table-wrap">
      <div class="tl-cal-weekdays">
        <span v-for="day in WEEKDAYS" :key="day">{{ day }}</span>
      </div>

      <div class="tl-cal-board" :class="{ 'tl-is-week': view === 'week' }">
        <div
          v-for="cell in calendarCells"
          :key="cell.key"
          class="tl-cal-cell"
          :class="{
            'tl-is-today': cell.isToday,
            'tl-is-selected': cell.isSelected && !cell.isToday,
            'tl-is-outside': !cell.isCurrentMonth && view === 'month'
          }"
          role="button"
          tabindex="0"
          :aria-label="cell.key"
          @click="emit('select-date', cell.key)"
          @keydown.enter.prevent="emit('select-date', cell.key)"
        >
          <div class="tl-cal-day-head">
            <span class="tl-cal-num">{{ cell.day }}</span>
            <span v-if="cell.isToday" class="tl-cal-today-tag">Today</span>
          </div>

          <div v-if="cell.items.length" class="tl-cal-items">
            <button
              v-for="item in cell.items"
              :key="item.id"
              type="button"
              class="tl-cal-chip"
              :class="{
                'tl-chip-green': item.tone === 'green',
                'tl-chip-amber': item.tone === 'amber'
              }"
              @click.stop="emit('select-item', item)"
            >
              <strong>{{ item.title }}</strong>
              <small v-if="item.timeLabel">{{ item.timeLabel }}</small>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="tl-cal-foot">
      <span class="tl-cal-foot-item"><i class="tl-cal-dot" /> Today</span>
      <span class="tl-cal-foot-item"><i class="tl-cal-dot tl-cal-dot-green" /> Completed deadline</span>
      <span>· {{ timezoneLabel }}</span>
    </div>
  </section>
</template>
