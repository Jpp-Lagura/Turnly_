<script setup>
const props = defineProps({
  modal: { type: String, default: null },
  store: { type: Object, required: true }
})

const emit = defineEmits(['close', 'toast'])

const busy = ref(false)
const formError = ref('')
const pw = reactive({ current: '', next: '', confirm: '', show: false })
const code = ref('')

const rules = computed(() => [
  { label: 'At least 8 characters', ok: pw.next.length >= 8 },
  { label: 'Upper and lower case letters', ok: /[a-z]/.test(pw.next) && /[A-Z]/.test(pw.next) },
  { label: 'At least one number', ok: /\d/.test(pw.next) }
])

const otherSessions = computed(() => props.store.account.sessions.filter((s) => !s.current))

watch(
  () => props.modal,
  () => {
    formError.value = ''
    Object.assign(pw, { current: '', next: '', confirm: '', show: false })
    code.value = ''
  }
)

function closeModal() {
  if (!busy.value) emit('close')
}

async function submitPassword() {
  busy.value = true
  formError.value = ''
  const r = await props.store.changePassword({ current: pw.current, next: pw.next, confirm: pw.confirm })
  busy.value = false
  if (!r.ok) {
    formError.value = r.error
    return
  }
  emit('close')
  emit('toast', 'Password updated')
}

async function submitTwoFactor() {
  busy.value = true
  formError.value = ''
  const r = await props.store.enableTwoFactor(code.value)
  busy.value = false
  if (!r.ok) {
    formError.value = r.error
    return
  }
  emit('close')
  emit('toast', 'Two-step verification is on')
}

function turnOffTwoFactor() {
  props.store.disableTwoFactor()
  emit('close')
  emit('toast', 'Two-step verification is off')
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="st-overlay" @click.self="closeModal">
    <div class="st-modal" role="dialog" aria-modal="true">
      <!-- Password -->
      <form v-if="modal === 'password'" @submit.prevent="submitPassword">
        <div class="st-modal-head">
          <h3>Change password</h3>
          <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
        </div>
        <div class="st-field">
          <label for="pw-cur">Current password</label>
          <input id="pw-cur" v-model="pw.current" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="current-password" />
        </div>
        <div class="st-field">
          <label for="pw-new">New password</label>
          <input id="pw-new" v-model="pw.next" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="new-password" />
        </div>
        <ul class="st-rules">
          <li v-for="r in rules" :key="r.label" :class="{ 'is-ok': r.ok }">{{ r.ok ? '✓' : '○' }} {{ r.label }}</li>
        </ul>
        <div class="st-field">
          <label for="pw-con">Confirm new password</label>
          <input id="pw-con" v-model="pw.confirm" class="st-input" :type="pw.show ? 'text' : 'password'" autocomplete="new-password" />
        </div>
        <label class="st-inline"><input v-model="pw.show" type="checkbox" /> Show passwords</label>
        <p v-if="formError" class="st-err">{{ formError }}</p>
        <div class="st-modal-actions">
          <button type="button" class="st-btn" @click="closeModal">Cancel</button>
          <button type="submit" class="st-btn st-btn--dark" :disabled="busy">{{ busy ? 'Updating…' : 'Update password' }}</button>
        </div>
      </form>

      <!-- Two-step -->
      <div v-else-if="modal === 'twofactor'">
        <div class="st-modal-head">
          <h3>Two-step verification</h3>
          <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
        </div>

        <template v-if="store.account.twoFactor">
          <p class="st-text">Two-step verification is on. You'll be asked for a code when you sign in on a new device.</p>
          <div class="st-modal-actions">
            <button type="button" class="st-btn" @click="closeModal">Close</button>
            <button type="button" class="st-btn st-btn--danger" @click="turnOffTwoFactor">Turn off</button>
          </div>
        </template>

        <form v-else @submit.prevent="submitTwoFactor">
          <p class="st-text">Enter the 6-digit code from your authenticator app to turn on two-step verification.</p>
          <div class="st-field">
            <label for="tf-code">Verification code</label>
            <input id="tf-code" v-model="code" class="st-input st-code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" />
          </div>
          <p v-if="formError" class="st-err">{{ formError }}</p>
          <div class="st-modal-actions">
            <button type="button" class="st-btn" @click="closeModal">Cancel</button>
            <button type="submit" class="st-btn st-btn--dark" :disabled="busy">{{ busy ? 'Verifying…' : 'Turn on' }}</button>
          </div>
        </form>
      </div>

      <!-- Sessions -->
      <div v-else-if="modal === 'sessions'">
        <div class="st-modal-head">
          <h3>Account sessions</h3>
          <button type="button" class="st-x" aria-label="Close" @click="closeModal">×</button>
        </div>
        <ul class="st-sessions">
          <li v-for="s in store.account.sessions" :key="s.id">
            <div>
              <strong>{{ s.device }}<span v-if="s.current" class="st-tag">This device</span></strong>
              <small>{{ s.location }} · {{ store.fmtDate(s.lastActive) }}, {{ store.fmtTime(s.lastActive) }}</small>
            </div>
            <button v-if="!s.current" type="button" class="st-btn" @click="store.signOutSession(s.id)">Sign out</button>
          </li>
        </ul>
        <div class="st-modal-actions">
          <button type="button" class="st-btn" @click="closeModal">Close</button>
          <button type="button" class="st-btn st-btn--danger" :disabled="!otherSessions.length" @click="store.signOutOthers">
            Sign out other sessions
          </button>
        </div>
      </div>
    </div>
    </div>
  </Transition>
</template>
