<script setup>
defineProps({
  total: { type: Number, required: true },
  active: { type: Number, required: true },
  inactive: { type: Number, required: true },
})
</script>

<template>
  <section class="um-stats" aria-label="User statistics">
    <article class="um-stat">
      <div>
        <span>Total users</span>
        <span class="um-stat-icon tone-indigo">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </span>
      </div>
      <strong>{{ total }}</strong>
    </article>
    <article class="um-stat">
      <div>
        <span>Active users</span>
        <span class="um-stat-icon tone-green">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>
        </span>
      </div>
      <strong>{{ active }}</strong>
    </article>
    <article class="um-stat">
      <div>
        <span>Inactive users</span>
        <span class="um-stat-icon tone-rose">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>
        </span>
      </div>
      <strong>{{ inactive }}</strong>
    </article>
  </section>
</template>
