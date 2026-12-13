<script setup>
import { Award, BookOpenCheck, CheckCircle2, Clock, ShieldCheck } from 'lucide-vue-next'

defineProps({
  cards: { type: Array, required: true },
  loading: { type: Boolean, default: false },
})

const ICONS = {
  submission: CheckCircle2,
  score: Award,
  clock: Clock,
  courses: BookOpenCheck,
  shield: ShieldCheck,
}
</script>

<template>
  <section class="rep-kpis" aria-label="Analytics key metrics">
    <article v-for="card in cards" :key="card.label" class="rep-kpi">
      <div class="rep-kpi-head">
        <span class="rep-kpi-label">{{ card.label }}</span>
        <span class="rep-kpi-icon" :class="`tone-${card.tone}`" aria-hidden="true">
          <component :is="ICONS[card.icon] || CheckCircle2" :size="15" />
        </span>
      </div>
      <strong>{{ loading ? '—' : card.value }}</strong>
      <small>{{ card.note }}</small>
    </article>
  </section>
</template>
