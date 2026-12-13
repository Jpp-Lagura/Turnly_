<script setup>
const props = defineProps({
  progress: { type: Number, required: true },
  completedCount: { type: Number, required: true },
  pendingCount: { type: Number, required: true }
})

const progressNote = computed(() =>
  props.progress >= 100
    ? 'All caught up. Great work!'
    : props.progress >= 50
      ? "You're halfway there. Keep it up!"
      : "Let's make progress, one step at a time."
)
</script>

<template>
  <section class="card progress-card">
    <h2>Your Progress</h2>

    <div class="progress-circle-wrap">
      <div
        class="progress-circle"
        :style="{ background: `conic-gradient(var(--progress-fill, #0f172a) 0% ${progress}%, var(--progress-track, #ececf8) ${progress}% 100%)` }"
      >
        <span class="progress-value">{{ progress }}%</span>
        <span class="progress-caption">completed</span>
      </div>
    </div>

    <div class="progress-legend">
      <span><i class="dot dot-deadline"></i> Submitted or graded</span>
      <span class="progress-count">{{ completedCount }}</span>
    </div>
    <div class="progress-legend">
      <span><i class="dot dot-muted"></i> Pending submission</span>
      <span class="progress-count">{{ pendingCount }}</span>
    </div>

    <p class="progress-note">{{ progressNote }}</p>
  </section>
</template>

<style scoped>
.progress-note {
  margin: 12px 0 0;
  font-size: 12px;
  color: #64748b;
}
</style>
