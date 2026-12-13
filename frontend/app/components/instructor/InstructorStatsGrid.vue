<script setup>
import { Users, Copy, ClipboardCheck, CheckCircle2, GraduationCap } from 'lucide-vue-next'

defineProps({
  stats: { type: Array, required: true }
})

const ICONS = { Users, Copy, ClipboardCheck, CheckCircle2, GraduationCap }
</script>

<template>
  <section class="tl-stats">
    <article v-for="s in stats" :key="s.id" class="tl-card tl-stat">
      <div class="tl-stat-head">
        {{ s.label }}
        <span class="tl-stat-icon" :class="`tl-${s.tone || 'success'}`">
          <component :is="ICONS[s.icon] || GraduationCap" :size="13" />
        </span>
      </div>
      <strong>{{ s.value }}</strong>
      <small>{{ s.hint }}</small>
    </article>
  </section>
</template>
