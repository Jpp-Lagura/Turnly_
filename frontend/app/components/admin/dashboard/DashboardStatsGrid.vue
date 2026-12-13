<script setup>
defineProps({
  stats: { type: Array, required: true },
})
</script>

<template>
  <section class="admin-stats" aria-label="Key metrics">
    <article v-for="stat in stats" :key="stat.label" class="admin-stat">
      <div class="admin-stat-head">
        <span>{{ stat.label }}</span>
        <span class="admin-stat-icon" :class="`tone-${stat.tone}`">
          <svg v-if="stat.icon === 'users'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <svg v-else-if="stat.icon === 'new'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
          <svg v-else-if="stat.icon === 'card'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>
          <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        </span>
      </div>
      <strong>{{ stat.value }}</strong>
    </article>
  </section>
</template>
