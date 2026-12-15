<script setup>
import {
  CheckCircle2,
  Fingerprint,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-vue-next'

defineProps({
  cards: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select-card'])

const ICONS = {
  total: ShieldCheck,
  success: CheckCircle2,
  failure: ShieldAlert,
  sensitive: SlidersHorizontal,
  integrity: Fingerprint,
  password: KeyRound,
}
</script>

<template>
  <section class="al-stats" aria-label="Audit security summary metrics">
    <article
      v-for="card in cards"
      :key="card.label"
      class="al-stat"
      :class="[
        `tone-${card.tone}`,
        {
          'al-stat--wide': card.wide,
          'al-stat--interactive': Boolean(card.filterKey),
          'is-active': Boolean(card.active),
        },
      ]"
      :role="card.filterKey ? 'button' : undefined"
      :tabindex="card.filterKey ? 0 : undefined"
      :aria-pressed="card.filterKey ? Boolean(card.active) : undefined"
      @click="card.filterKey && emit('select-card', card)"
      @keydown.enter.prevent="card.filterKey && emit('select-card', card)"
      @keydown.space.prevent="card.filterKey && emit('select-card', card)"
    >
      <div class="al-stat-head">
        <span class="al-stat-label">{{ card.label }}</span>
        <span class="al-stat-icon" :class="`tone-${card.tone}`" aria-hidden="true">
          <component :is="ICONS[card.icon] || ShieldCheck" :size="15" />
        </span>
      </div>
      <strong>{{ loading ? '—' : card.value }}</strong>
      <small>{{ card.note }}</small>
    </article>
  </section>
</template>
