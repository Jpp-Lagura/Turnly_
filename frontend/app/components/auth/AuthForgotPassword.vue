<script setup>
const props = defineProps({
  step: { type: String, default: 'request' },
  form: { type: Object, required: true },
  errors: { type: Object, required: true },
  loading: { type: Boolean, default: false },
  expiresInMinutes: { type: Number, default: 15 }
})

const emit = defineEmits(['submit', 'clear', 'switch-mode', 'change-email'])

const showPassword = ref(false)
const showConfirmPassword = ref(false)
const copiedLink = ref(false)
let copyTimer = null

const resetLink = computed(() => {
  if (!props.form.token) return ''
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const params = new URLSearchParams({
    mode: 'reset',
    token: props.form.token
  })
  if (props.form.email) {
    params.set('email', props.form.email)
  }
  return `${origin}/auth?${params.toString()}`
})

async function copyResetLink() {
  if (!resetLink.value || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return
  }
  try {
    await navigator.clipboard.writeText(resetLink.value)
    copiedLink.value = true
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedLink.value = false
    }, 2000)
  } catch {
    copiedLink.value = false
  }
}

onBeforeUnmount(() => {
  clearTimeout(copyTimer)
})
</script>

<template>
  <div v-if="step === 'done'" id="forgotSuccess" class="reset-success" role="status">
    <div class="reset-success-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </div>

    <div class="reset-success-copy">
      <h2>Password updated</h2>
      <p>
        Your password has been reset. You can now log in with your new credentials.
      </p>
    </div>

    <button
      id="backToLoginBtn"
      type="button"
      class="btn"
      @click="emit('switch-mode', 'login')"
    >
      Back to log in
    </button>
  </div>

  <form
    v-else
    id="forgotPasswordForm"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <!-- STEP 1: REQUEST RESET TOKEN -->
    <template v-if="step === 'request'">
      <div
        class="field"
        data-field
        :class="{ invalid: errors.email }"
      >
        <label for="f-email">School email</label>

        <div class="input">
          <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
          </svg>

          <input
            id="f-email"
            v-model.trim="form.email"
            type="email"
            autocomplete="email"
            placeholder="name@school.edu"
            :aria-invalid="!!errors.email"
            :aria-describedby="errors.email ? 'f-email-error' : 'f-email-hint'"
            @input="emit('clear', 'email')"
          >
        </div>

        <span v-if="errors.email" id="f-email-error" class="err">
          {{ errors.email[0] }}
        </span>

        <span v-else id="f-email-hint" class="hint">
          Available for active student and instructor accounts.
        </span>
      </div>

      <button
        id="forgotBtn"
        class="btn"
        type="submit"
        :disabled="loading"
      >
        {{ loading ? 'Verifying account…' : 'Continue to reset' }}
      </button>
    </template>

    <!-- STEP 2: SET & CONFIRM NEW PASSWORD -->
    <template v-else>
      <div class="reset-token-banner" role="status">
        <div class="reset-token-top">
          <span class="reset-token-title">
            Resetting
            <strong v-if="form.email">{{ form.email }}</strong>
            <template v-else>your account password</template>
          </span>

          <button
            type="button"
            class="token-inline-btn"
            @click="emit('change-email')"
          >
            Change email
          </button>
        </div>

        <div class="reset-token-meta">
          <span>Single-use token · Expires in {{ expiresInMinutes }} min</span>
          <button
            v-if="form.token"
            type="button"
            class="token-inline-btn"
            @click="copyResetLink"
          >
            {{ copiedLink ? 'Link copied' : 'Copy reset link' }}
          </button>
        </div>
      </div>

      <div
        class="field"
        data-field
        :class="{ invalid: errors.password }"
      >
        <label for="f-pw">New password</label>

        <div class="input has-toggle">
          <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="11" width="16" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>

          <input
            id="f-pw"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            placeholder="Create new password"
            :aria-invalid="!!errors.password"
            :aria-describedby="errors.password ? 'f-pw-error' : 'f-pw-hint'"
            @input="emit('clear', 'password')"
          >

          <button
            type="button"
            class="toggle"
            :aria-label="showPassword ? 'Hide new password' : 'Show new password'"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>

        <span v-if="errors.password" id="f-pw-error" class="err">
          {{ errors.password[0] }}
        </span>

        <span v-else id="f-pw-hint" class="hint">
          At least 8 characters and different from your previous password.
        </span>
      </div>

      <div
        class="field"
        data-field
        :class="{ invalid: errors.confirmPassword }"
      >
        <label for="f-confirm">Confirm new password</label>

        <div class="input has-toggle">
          <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="11" width="16" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>

          <input
            id="f-confirm"
            v-model="form.confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            autocomplete="new-password"
            placeholder="Re-enter new password"
            :aria-invalid="!!errors.confirmPassword"
            :aria-describedby="errors.confirmPassword ? 'f-confirm-error' : undefined"
            @input="emit('clear', 'confirmPassword')"
          >

          <button
            type="button"
            class="toggle"
            :aria-label="showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'"
            @click="showConfirmPassword = !showConfirmPassword"
          >
            {{ showConfirmPassword ? 'Hide' : 'Show' }}
          </button>
        </div>

        <span v-if="errors.confirmPassword" id="f-confirm-error" class="err">
          {{ errors.confirmPassword[0] }}
        </span>
      </div>

      <span v-if="errors.token" id="f-token-error" class="err">
        {{ errors.token[0] }}
      </span>

      <button
        id="resetBtn"
        class="btn"
        type="submit"
        :disabled="loading"
      >
        {{ loading ? 'Updating password…' : 'Reset password' }}
      </button>
    </template>

    <p class="switch">
      Remembered your password?
      <button
        type="button"
        class="back-login-link"
        @click="emit('switch-mode', 'login')"
      >
        Back to log in
      </button>
    </p>
  </form>
</template>

<style scoped>
.reset-token-banner {
  display: grid;
  gap: 6px;
  padding: 11px 13px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.4;
}

.reset-token-top,
.reset-token-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.reset-token-title {
  color: var(--ink);
  min-width: 0;
  word-break: break-word;
}

.reset-token-meta {
  color: var(--muted);
  font-size: 12px;
}

.token-inline-btn {
  background: none;
  border: 0;
  padding: 0;
  color: var(--brand);
  font: 600 12.5px var(--font-body);
  cursor: pointer;
}

.token-inline-btn:hover {
  text-decoration: underline;
}

.reset-success {
  margin-top: 22px;
  display: grid;
  justify-items: center;
  gap: 16px;
  text-align: center;
}

.reset-success-badge {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--color-success-soft, #dcfce7);
  color: var(--color-success, #15803d);
}

.reset-success-badge svg {
  width: 26px;
  height: 26px;
}

.reset-success-copy {
  display: grid;
  gap: 6px;
}

.reset-success-copy h2 {
  margin: 0;
  font: 700 19px/1.25 var(--font-head);
  color: var(--ink);
}

.reset-success-copy p {
  color: var(--muted);
  font-size: 14.5px;
}
</style>
