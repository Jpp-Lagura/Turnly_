<script setup>
defineProps({
  selectedDayMeta: { type: Object, required: true },
  selectedDayItems: { type: Array, required: true },
  toReviewCount: { type: Number, required: true },
  spotlightItem: { type: Object, default: null },
  earlierThisMonth: { type: Array, required: true }
})

const emit = defineEmits(['open-item', 'create-for-day'])

function formatLongDate(dateObj, timeLabel) {
  if (!dateObj) return ''
  const date = dateObj.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  })
  return timeLabel ? `${date} · ${timeLabel}` : date
}

function formatShortDue(dateObj, timeLabel) {
  if (!dateObj) return ''
  const date = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
  return timeLabel ? `${date} · ${timeLabel}` : date
}
</script>

<template>
  <aside class="tl-cal-side">
    <!-- Today / Selected Day Card -->
    <section class="tl-card tl-side-card">
      <h3>{{ selectedDayMeta.title }}</h3>
      <p class="tl-side-sub">{{ selectedDayMeta.subtitle }}</p>

      <ul v-if="selectedDayItems.length" class="tl-day-list">
        <li
          v-for="item in selectedDayItems"
          :key="item.id"
          class="tl-day-item"
          @click="emit('open-item', item)"
        >
          <div>
            <b>{{ item.title }}</b>
            <small>{{ item.courseCode }} · {{ item.timeLabel || 'All day' }}</small>
          </div>
          <span
            class="tl-pill"
            :class="item.tone === 'green' ? 'tl-pill-green' : item.tone === 'amber' ? 'tl-pill-amber' : 'tl-pill-dark'"
          >
            {{ item.kind === 'assignment' ? 'Due' : 'Event' }}
          </span>
        </li>
      </ul>
      <p v-else class="tl-side-empty">
        {{ selectedDayMeta.isToday ? 'No assignments due today.' : 'No assignments or events on this date.' }}
      </p>

      <NuxtLink to="/instructor/submissions" class="tl-side-link">
        {{ toReviewCount }} submission{{ toReviewCount === 1 ? '' : 's' }} ready to review →
      </NuxtLink>
    </section>

    <!-- Spotlight / Due Soon Card -->
    <section v-if="spotlightItem" class="tl-card tl-side-card">
      <span class="tl-pill" :class="spotlightItem.badgeTone">
        <span class="tl-dot" /> {{ spotlightItem.badge }}
      </span>
      <h3 class="tl-spot-title">{{ spotlightItem.title }}</h3>
      <p class="tl-spot-meta">{{ spotlightItem.courseCode }} · {{ spotlightItem.section }}</p>
      <p class="tl-spot-meta">{{ formatShortDue(spotlightItem.dateObj, spotlightItem.timeLabel) }}</p>
      <button type="button" class="tl-btn tl-btn-dark tl-btn-block" @click="emit('open-item', spotlightItem)">
        {{ spotlightItem.kind === 'assignment' ? 'View Assignment' : 'View Event' }}
      </button>
    </section>

    <!-- Earlier this month Card -->
    <section class="tl-card tl-side-card">
      <h3>Earlier this month</h3>

      <div v-if="earlierThisMonth.length" class="tl-earlier-list">
        <article
          v-for="item in earlierThisMonth"
          :key="item.id"
          class="tl-earlier-item"
          @click="emit('open-item', item)"
        >
          <b>{{ item.title }}</b>
          <p>{{ formatLongDate(item.dateObj, item.timeLabel) }}</p>
          <div class="tl-earlier-stats">
            {{ item.submitted }} / {{ item.total }} submitted · {{ item.graded }} graded
          </div>
          <span v-if="item.completed" class="tl-status-ok">
            <span class="tl-dot" /> All grades published
          </span>
          <span v-else class="tl-status-warn">
            <span class="tl-dot" /> {{ item.needReview }} awaiting review
          </span>
        </article>
      </div>
      <p v-else class="tl-side-sub" style="margin-bottom: 0;">
        No completed deadlines earlier this month.
      </p>
    </section>

    <p class="tl-cal-helper">
      Course deadlines are shown automatically. All times follow your workspace time zone.
    </p>
  </aside>
</template>
