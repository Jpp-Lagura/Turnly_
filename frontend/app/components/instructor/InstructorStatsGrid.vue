<script setup>
import { Users, Copy, ClipboardCheck, CheckCircle2, GraduationCap } from 'lucide-vue-next'

defineProps({
  stats: { type: Array, required: true },
  interactive: { type: Boolean, default: false }
})

const emit = defineEmits(['select'])

const ICONS = { Users, Copy, ClipboardCheck, CheckCircle2, GraduationCap }
</script>

<template>
  <section class="tl-stats">
    <article
      v-for="s in stats"
      :key="s.id"
      class="tl-card tl-stat"
      :class="{ 'tl-stat-clickable': interactive }"
      :role="interactive ? 'button' : undefined"
      :tabindex="interactive ? 0 : undefined"
      @click="interactive && emit('select', s)"
      @keydown.enter="interactive && emit('select', s)"
      @keydown.space.prevent="interactive && emit('select', s)"
    >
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
