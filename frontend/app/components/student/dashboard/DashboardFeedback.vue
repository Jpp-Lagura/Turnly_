<script setup>
import { initials } from '~/utils/assignments-labels'

defineProps({
  items: { type: Array, required: true }
})

const DATE_SHORT = { month: 'short', day: 'numeric' }
const fmtShort = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', DATE_SHORT) : '-'
</script>

<template>
  <section class="card">
    <h2>Recent Feedback</h2>
    <p v-if="!items.length" class="state-msg">No feedback yet.</p>

    <div v-for="r in items" :key="r.id" class="feedback-item">
      <div class="feedback-top">
        <span class="feedback-title">{{ r.title }}</span>
        <span class="feedback-score">{{ r.grade }} / {{ r.maxGrade }}</span>
      </div>

      <p class="feedback-text">{{ r.feedback?.text }}</p>

      <div v-if="r.feedback" class="feedback-author">
        <div class="mini-avatar">{{ initials(r.feedback.by ?? '') }}</div>
        <span>{{ r.feedback.by }} · {{ fmtShort(r.feedback.date) }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.state-msg { margin: 0 0 16px; font-size: 13.5px; color: #64748b; }
</style>
