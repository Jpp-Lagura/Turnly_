<script setup>
defineProps({
  form: { type: Object, required: true },
  errors: { type: Object, required: true },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['submit', 'clear', 'switch-mode'])
const showPassword = ref(false)
const showResetHelp = ref(false)
</script>

<template>
  <form
    id="loginForm"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <!-- EMAIL -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.email }"
    >
      <label for="l-email">Username or Email</label>

      <div class="input">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>

        <input
          id="l-email"
          v-model.trim="form.email"
          type="text"
          autocomplete="username"
          placeholder="Username or Email"
          :aria-invalid="!!errors.email"
          :aria-describedby="errors.email ? 'l-email-error' : undefined"
          @input="emit('clear', 'email')"
        >
      </div>

      <span v-if="errors.email" id="l-email-error" class="err">
        {{ errors.email[0] }}
      </span>
    </div>

    <!-- PASSWORD -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.password }"
    >
      <div class="label-row">
        <label for="l-pw">Password</label>
        <button
          type="button"
          class="forgot-trigger"
          :aria-expanded="showResetHelp"
          aria-controls="login-reset-help"
          @click="showResetHelp = !showResetHelp"
        >
          Forgot password?
        </button>
      </div>

      <p v-if="showResetHelp" id="login-reset-help" class="reset-help" role="status">
        Contact your workspace administrator or email
        <a href="mailto:support@turnly.com?subject=Password%20reset">support@turnly.com</a>
        for an audited password reset.
      </p>

      <div class="input has-toggle">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="11" width="16" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>

        <input
          id="l-pw"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="current-password"
          placeholder="Enter Password"
          :aria-invalid="!!errors.password"
          :aria-describedby="errors.password ? 'l-password-error' : undefined"
          @input="emit('clear', 'password')"
        >

        <button
          type="button"
          class="toggle"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword"
        >
          {{ showPassword ? 'Hide' : 'Show' }}
        </button>
      </div>

      <span v-if="errors.password" id="l-password-error" class="err">
        {{ errors.password[0] }}
      </span>
    </div>

    <!-- REMEMBER ME -->
    <label class="check">
      <input v-model="form.remember" type="checkbox">
      <span>Keep me logged in on this device</span>
    </label>

    <!-- SUBMIT -->
    <button
      id="loginBtn"
      class="btn"
      type="submit"
      :disabled="loading"
    >
      {{ loading ? 'Signing in…' : 'Log in' }}
    </button>

    <p class="switch">
      New to Turnly?
      <button type="button" @click="emit('switch-mode', 'signup')">
        Create an account
      </button>
    </p>
  </form>
</template>

<style scoped>
.forgot-trigger {
  background: none;
  border: none;
  padding: 2px 4px;
  font: 600 13px var(--font-body);
  color: var(--brand);
  cursor: pointer;
  border-radius: 6px;
}

.forgot-trigger:hover {
  text-decoration: underline;
}

.reset-help {
  margin: 2px 0 4px;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--muted);
}

.reset-help a {
  color: var(--brand);
  font-weight: 600;
  text-decoration: underline;
}
</style>
