<script setup>
defineProps({
  account: { type: Object, required: true },
  fmtDate: { type: Function, required: true }
})

const emit = defineEmits(['open-modal'])
</script>

<template>
  <section id="st-security" class="st-card">
    <h2 class="st-h2">Security</h2>
    <p class="st-muted">Keep your account and coursework protected.</p>

    <div class="st-sec">
      <div>
        <strong>Password</strong>
        <small>
          {{ account.passwordChangedAt
            ? `Last changed ${fmtDate(account.passwordChangedAt)}.`
            : 'Manage your sign-in credentials securely.' }}
        </small>
      </div>
      <button type="button" class="st-btn st-btn--bold" @click="emit('open-modal', 'password')">Change password</button>
    </div>

    <div class="st-sec st-sec--box">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="m9 12 2 2 4-4" />
      </svg>
      <div class="st-sec-grow">
        <strong>Two-step verification</strong>
        <small>{{ account.twoFactor ? 'On. Your account has an extra layer of protection.' : 'Add an extra layer of account protection.' }}</small>
      </div>
      <button type="button" class="st-btn st-btn--bold" @click="emit('open-modal', 'twofactor')">
        {{ account.twoFactor ? 'Manage' : 'Set up' }}
      </button>
    </div>

    <div class="st-sec">
      <div>
        <strong>Account sessions</strong>
        <small>Review where you're signed in.</small>
      </div>
      <button type="button" class="st-btn st-btn--bold" @click="emit('open-modal', 'sessions')">Manage sessions</button>
    </div>
  </section>
</template>
