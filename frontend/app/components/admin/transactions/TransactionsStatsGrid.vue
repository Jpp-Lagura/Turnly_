<script setup>
import { Activity, ArrowUpRight, CalendarClock, Layers, UserCheck } from 'lucide-vue-next'

defineProps({
  cards: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select-card'])

const ICONS = {
  total: Activity,
  today: CalendarClock,
  topUser: UserCheck,
  topModule: Layers,
}
</script>

<template>
  <section class="tx-stats tx-stats--four" aria-label="Activity summary metrics">
    <template v-if="loading">
      <div v-for="n in 4" :key="n" class="tx-stat tx-stat--skeleton" aria-hidden="true">
        <div class="tx-skel-line tx-skel-line--sm" />
        <div class="tx-skel-line tx-skel-line--lg" />
        <div class="tx-skel-line tx-skel-line--md" />
      </div>
    </template>

    <template v-else>
      <button
        v-for="card in cards"
        :key="card.key || card.label"
        type="button"
        class="tx-stat tx-stat--interactive"
        :class="[`tone-${card.tone}`, { 'is-active': card.active }]"
        :disabled="card.disabled"
        :aria-pressed="card.toggleable ? Boolean(card.active) : undefined"
        :title="card.actionHint || String(card.value)"
        @click="emit('select-card', card)"
      >
        <div class="tx-stat-head">
          <span class="tx-stat-label">{{ card.label }}</span>
          <span class="tx-stat-icon" :class="`tone-${card.tone}`" aria-hidden="true">
            <component :is="ICONS[card.icon] || Activity" :size="15" />
          </span>
        </div>
        <strong class="tx-stat-val">{{ card.value }}</strong>
        <div class="tx-stat-foot">
          <small>{{ card.note }}</small>
          <span v-if="!card.disabled && card.actionLabel" class="tx-stat-cta" aria-hidden="true">
            {{ card.active ? 'Filtered' : card.actionLabel }}
            <ArrowUpRight :size="11" />
          </span>
        </div>
      </button>
    </template>
  </section>
</template>
