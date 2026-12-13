<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { useSettingsStore } from '~/stores/settings'

definePageMeta({ middleware: 'auth', role: 'student' })

const store = useSettingsStore()
const auth = useAuthStore()
await store.load()
store.setIdentity(auth.user)
const { draft } = storeToRefs(store)

const tabs = [
  { key: 'profile', label: 'Profile & account' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'appearance', label: 'Appearance' },
  { key: 'security', label: 'Security' }
]
const activeTab = ref('profile')
function goTo(key) {
  activeTab.value = key
  document.getElementById(`st-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const touched = reactive({})
const attempted = ref(false)
const showErr = (f) => ((touched[f] || attempted.value) ? store.errors[f] : '')
const touchField = (f) => { touched[f] = true }

const { toast, showToast } = useToast(2600)

function clearValidation() {
  attempted.value = false
  Object.keys(touched).forEach((k) => delete touched[k])
}

const saving = ref(false)

async function onSave() {
  attempted.value = true
  if (!store.isValid || saving.value) {
    if (!store.isValid) goTo('profile')
    return
  }
  saving.value = true
  try {
    const ok = await store.save()
    if (ok) {
      clearValidation()
      showToast('Settings saved')
    }
  } finally {
    saving.value = false
  }
}

function onCancel() {
  store.discard()
  clearValidation()
  showToast('Changes discarded')
}

const modal = ref(null)
useEscapeKey(() => { modal.value = null })

let mq
const onSystemChange = () => store.applyTheme(store.draft.appearance.theme)
const onBeforeUnload = (e) => {
  if (store.isDirty) {
    e.preventDefault()
    e.returnValue = ''
  }
}

onMounted(() => {
  mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', onSystemChange)
  window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', onSystemChange)
  window.removeEventListener('beforeunload', onBeforeUnload)
  if (store.isDirty) store.discard()
})

onBeforeRouteLeave((to) => {
  if (!store.isDirty || to.path === '/auth') return true
  return window.confirm('You have unsaved changes. Leave without saving?')
})
</script>

<template>
  <div class="st">
    <!-- Header -->
    <header class="st-head">
      <div>
        <h1 class="st-title">Settings</h1>
        <p class="st-sub">Make Turnly work for you. Manage your profile and workspace preferences.</p>
      </div>
      <div class="st-semester">
        <label for="st-sem">Semester</label>
        <div class="st-select">
          <select id="st-sem" v-model="draft.workspace.semester">
            <option v-for="s in store.semesters" :key="s" :value="s">{{ s }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </header>

    <!-- Tabs -->
    <nav class="st-tabs" aria-label="Settings sections">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        class="st-tab"
        :class="{ 'is-active': activeTab === t.key }"
        :aria-current="activeTab === t.key ? 'true' : undefined"
        @click="goTo(t.key)"
      >
        {{ t.label }}
      </button>
    </nav>

    <div class="st-grid">
      <!-- LEFT -->
      <div class="st-col">
        <StudentSettingsProfileCard
          :profile="draft.profile"
          :delivery="draft.notifications.delivery"
          :initials="store.initials"
          :subtitle="store.profileSubtitle"
          :show-err="showErr"
          :set-avatar="store.setAvatar"
          :remove-avatar="store.removeAvatar"
          @touch="touchField"
        />

        <StudentSettingsAppearanceCard
          :appearance="draft.appearance"
          :themes="store.options.themes"
          :timezones="store.options.timezones"
          :date-format-options="store.dateFormatOptions"
          :time-format-options="store.timeFormatOptions"
          @set-theme="store.setTheme"
        />
      </div>

      <!-- RIGHT -->
      <div class="st-col">
        <StudentSettingsNotificationsCard
          :notifications="draft.notifications"
          :notification-types="store.options.notificationTypes"
          :remind-before-options="store.options.remindBefore"
          :delivery-options="store.options.delivery"
          @touch-email="touchField('email')"
        />

        <StudentSettingsSecurityCard
          :account="store.account"
          :fmt-date="store.fmtDate"
          @open-modal="modal = $event"
        />
      </div>
    </div>

    <!-- Info banner -->
    <div class="st-info" role="status">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
      <span>{{ store.bannerText }}</span>
    </div>

    <!-- Action bar -->
    <div class="st-actions">
      <div>
        <strong>Your workspace, your way</strong>
        <small :class="{ 'is-dirty': store.isDirty }">
          {{ store.isDirty ? 'You have unsaved changes.' : 'Changes apply to your Turnly account.' }}
        </small>
      </div>
      <div class="st-actions-btns">
        <button type="button" class="st-btn" :disabled="!store.isDirty" @click="onCancel">Cancel</button>
        <button type="button" class="st-btn st-btn--dark" :disabled="!store.isDirty" @click="onSave">Save changes</button>
      </div>
    </div>

    <footer class="st-foot">Turnly · Fall 2026 · All times shown in local workspace time</footer>

    <!-- Toast -->
    <Transition name="st-toast">
      <div v-if="toast" class="st-toast" role="status">{{ toast }}</div>
    </Transition>

    <StudentSettingsSecurityModals
      :modal="modal"
      :store="store"
      @close="modal = null"
      @toast="showToast"
    />
  </div>
</template>

<style src="~/assets/css/student-settings.css"></style>
