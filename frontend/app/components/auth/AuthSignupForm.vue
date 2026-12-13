<script setup>
import { DEPARTMENTS } from '~/utils/auth-schemas'

defineProps({
  role: { type: String, required: true },
  form: { type: Object, required: true },
  errors: { type: Object, required: true },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['submit', 'clear', 'switch-mode'])
const showPassword = ref(false)
</script>

<template>
  <form
    id="signupForm"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <!-- FULL NAME -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.name }"
    >
      <label for="s-name">Full name</label>

      <div class="input">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>

        <input
          id="s-name"
          v-model.trim="form.name"
          type="text"
          autocomplete="name"
          placeholder="Full Name"
          :aria-invalid="!!errors.name"
          :aria-describedby="errors.name ? 's-name-error' : undefined"
          @input="emit('clear', 'name')"
        >
      </div>

      <span v-if="errors.name" id="s-name-error" class="err">
        {{ errors.name[0] }}
      </span>
    </div>

    <!-- STUDENT ID -->
    <div
      v-if="role === 'student'"
      id="studentField"
      class="field"
      data-field
      :class="{ invalid: errors.studentId }"
    >
      <label for="s-id">Student ID</label>

      <div class="input">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="11" r="2" />
          <path d="M6 16c.6-1.4 1.8-2 3-2s2.4.6 3 2M15 10h3M15 14h3" />
        </svg>

        <input
          id="s-id"
          v-model.trim="form.studentId"
          type="text"
          inputmode="numeric"
          placeholder="e.g. 261-01234"
          :aria-invalid="!!errors.studentId"
          :aria-describedby="errors.studentId ? 's-id-error' : undefined"
          @input="emit('clear', 'studentId')"
        >
      </div>

      <span v-if="errors.studentId" id="s-id-error" class="err">
        {{ errors.studentId[0] }}
      </span>
    </div>

    <!-- INSTRUCTOR DEPARTMENT -->
    <div
      v-else
      id="instructorField"
      class="field"
      data-field
      :class="{ invalid: errors.department }"
    >
      <label for="s-dept">Department</label>

      <div class="input">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 21V7l8-4 8 4v14M9 21v-6h6v6" />
        </svg>

        <select
          id="s-dept"
          v-model="form.department"
          :aria-invalid="!!errors.department"
          :aria-describedby="errors.department ? 's-dept-error' : undefined"
          @change="emit('clear', 'department')"
        >
          <option value="">Select your department</option>
          <option v-for="dept in DEPARTMENTS" :key="dept">{{ dept }}</option>
        </select>
      </div>

      <span v-if="errors.department" id="s-dept-error" class="err">
        {{ errors.department[0] }}
      </span>
    </div>

    <!-- EMAIL -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.email }"
    >
      <label for="s-email">School email</label>

      <div class="input">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>

        <input
          id="s-email"
          v-model.trim="form.email"
          type="email"
          autocomplete="email"
          placeholder="Email"
          :aria-invalid="!!errors.email"
          :aria-describedby="errors.email ? 's-email-error' : undefined"
          @input="emit('clear', 'email')"
        >
      </div>

      <span v-if="errors.email" id="s-email-error" class="err">
        {{ errors.email[0] }}
      </span>
    </div>

    <!-- PASSWORD -->
    <div
      class="field"
      data-field
      :class="{ invalid: errors.password }"
    >
      <label for="s-pw">Password</label>

      <div class="input has-toggle">
        <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="11" width="16" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>

        <input
          id="s-pw"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          placeholder="Create password"
          :aria-invalid="!!errors.password"
          :aria-describedby="errors.password ? 's-pw-error' : 's-pw-hint'"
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

      <span v-if="errors.password" id="s-pw-error" class="err">
        {{ errors.password[0] }}
      </span>

      <span v-else id="s-pw-hint" class="hint">
        At least 8 characters.
      </span>
    </div>

    <!-- TERMS -->
    <label id="termsRow" class="check">
      <input
        id="terms"
        v-model="form.terms"
        type="checkbox"
        :aria-invalid="!!errors.terms"
        :aria-describedby="errors.terms ? 's-terms-error' : undefined"
        @change="emit('clear', 'terms')"
      >

      <span>
        I agree to the Terms of Service and Privacy Policy for this workspace.
      </span>
    </label>

    <span v-if="errors.terms" id="s-terms-error" class="err terms-err">
      {{ errors.terms[0] }}
    </span>

    <!-- SUBMIT -->
    <button
      id="signupBtn"
      class="btn"
      type="submit"
      :disabled="loading"
    >
      {{ loading ? 'Creating account…' : `Create ${role} account` }}
    </button>

    <p class="switch">
      Already have an account?
      <button type="button" @click="emit('switch-mode', 'login')">
        Log in
      </button>
    </p>
  </form>
</template>

<style scoped>
.terms-err {
  display: block;
  margin: -6px 0 12px;
}
</style>
