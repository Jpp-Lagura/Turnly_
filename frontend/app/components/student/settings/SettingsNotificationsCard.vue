<script setup>
defineProps({
  notifications: { type: Object, required: true },
  notificationTypes: { type: Array, required: true },
  remindBeforeOptions: { type: Array, required: true },
  deliveryOptions: { type: Array, required: true }
})

const emit = defineEmits(['touch-email'])
</script>

<template>
  <section id="st-notifications" class="st-card">
    <h2 class="st-h2">Notifications</h2>
    <p class="st-muted">Stay informed without losing focus.</p>

    <ul class="st-checks">
      <li v-for="n in notificationTypes" :key="n.key">
        <label class="st-check">
          <input v-model="notifications[n.key]" type="checkbox" />
          <span class="st-box">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <span class="st-check-text">
            <strong>{{ n.title }}</strong>
            <small>{{ n.text }}</small>
          </span>
        </label>
      </li>
    </ul>

    <div class="st-row2 st-divider">
      <div class="st-field">
        <label for="st-remind">Remind me</label>
        <div class="st-select">
          <select id="st-remind" v-model="notifications.remindBefore" :disabled="!notifications.assignmentReminders">
            <option v-for="o in remindBeforeOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
      <div class="st-field">
        <label for="st-delivery">Delivery</label>
        <div class="st-select">
          <select id="st-delivery" v-model="notifications.delivery" @change="emit('touch-email')">
            <option v-for="o in deliveryOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </div>
    <p class="st-hint">You can review all notifications from the bell in your workspace.</p>
  </section>
</template>
