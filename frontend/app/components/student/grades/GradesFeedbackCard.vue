<script setup>
defineProps({
  items: { type: Array, required: true }
})

const initials = (name) =>
  name
    .replace(/^(Dr|Prof)\.?\s+/i, '')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
</script>

<template>
  <section class="gr-card gr-feedback">
    <h2 class="gr-h2">Recent instructor feedback</h2>

    <ul v-if="items.length" class="gr-fb-list">
      <li v-for="f in items" :key="f.id" class="gr-fb">
        <div class="gr-fb-who">
          <span class="gr-avatar">{{ initials(f.instructor) }}</span>
          <div>
            <strong>{{ f.instructor }}</strong>
            <small>{{ f.courseCode }}</small>
          </div>
        </div>
        <div class="gr-fb-line">
          <strong>{{ f.assignment }}</strong>
          <strong>{{ f.score }}/{{ f.points }}</strong>
        </div>
        <p class="gr-fb-text">{{ f.comment }}</p>
      </li>
    </ul>
    <p v-else class="gr-empty">No feedback yet.</p>

    <NuxtLink to="/student/submissions" class="gr-link">View graded submissions →</NuxtLink>
  </section>
</template>
