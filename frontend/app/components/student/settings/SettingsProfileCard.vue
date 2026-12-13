<script setup>
const props = defineProps({
  profile: { type: Object, required: true },
  delivery: { type: String, required: true },
  initials: { type: String, required: true },
  subtitle: { type: String, required: true },
  showErr: { type: Function, required: true },
  setAvatar: { type: Function, required: true },
  removeAvatar: { type: Function, required: true }
})

const emit = defineEmits(['touch'])

const photoInput = ref(null)
const photoMsg = ref('')

async function onPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  photoMsg.value = await props.setAvatar(file)
}
</script>

<template>
  <section id="st-profile" class="st-card">
    <h2 class="st-h2">Profile &amp; account</h2>
    <p class="st-muted">Your name is shown on assignments and submissions.</p>

    <div class="st-me">
      <span class="st-avatar">
        <img v-if="profile.avatar" :src="profile.avatar" alt="Your profile photo" />
        <template v-else>{{ initials }}</template>
      </span>
      <div class="st-me-text">
        <strong>{{ profile.displayName || `${profile.firstName} ${profile.lastName}` }}</strong>
        <small>{{ subtitle }}</small>
      </div>
      <div class="st-me-actions">
        <button v-if="profile.avatar" type="button" class="st-btn st-btn--ghost" @click="removeAvatar">Remove</button>
        <button type="button" class="st-btn" @click="photoInput?.click()">Change photo</button>
      </div>
      <input ref="photoInput" type="file" hidden accept="image/png,image/jpeg,image/webp" @change="onPhoto" />
    </div>
    <p v-if="photoMsg" class="st-err">{{ photoMsg }}</p>

    <div class="st-row2">
      <div class="st-field">
        <label for="st-first">First name</label>
        <input id="st-first" v-model="profile.firstName" class="st-input" type="text" autocomplete="given-name" placeholder="First name" @blur="emit('touch', 'firstName')" />
        <p v-if="showErr('firstName')" class="st-err">{{ showErr('firstName') }}</p>
      </div>
      <div class="st-field">
        <label for="st-last">Last name</label>
        <input id="st-last" v-model="profile.lastName" class="st-input" type="text" autocomplete="family-name" placeholder="Last name" @blur="emit('touch', 'lastName')" />
        <p v-if="showErr('lastName')" class="st-err">{{ showErr('lastName') }}</p>
      </div>
    </div>

    <div class="st-field">
      <label for="st-display">Display name</label>
      <input id="st-display" v-model="profile.displayName" class="st-input" type="text" placeholder="How your name appears" @blur="emit('touch', 'displayName')" />
      <p v-if="showErr('displayName')" class="st-err">{{ showErr('displayName') }}</p>
    </div>

    <div class="st-field">
      <label for="st-email">Contact email {{ delivery === 'in-app' ? '(optional)' : '' }}</label>
      <input id="st-email" v-model="profile.email" class="st-input" type="email" autocomplete="email" placeholder="Add your preferred email address" @blur="emit('touch', 'email')" />
      <p v-if="showErr('email')" class="st-err">{{ showErr('email') }}</p>
      <p v-else class="st-hint">Use your institution's account portal to update your sign-in email.</p>
    </div>
  </section>
</template>
