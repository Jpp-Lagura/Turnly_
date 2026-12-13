<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  LayoutGrid,
  BookOpen,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
  ArrowBigLeft,
  X,
} from 'lucide-vue-next'
import { INSTRUCTOR_NAV_ITEMS } from '~/constants/navigation'
import { useSettingsStore } from '~/stores/settings'
import { initialsOf } from '~/utils/db'

const ICONS = {
  LayoutGrid,
  BookOpen,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
}

const auth = useAuthStore()
const settings = useSettingsStore()
const menuOpen = ref(false)
const route = useRoute()

const displayName = computed(() =>
  String(auth.user?.name || settings.saved.profile.displayName || 'Instructor').trim()
)
const initials = computed(() => initialsOf(displayName.value))
const avatar = computed(() =>
  String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null
)

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

function closeMenu() {
  menuOpen.value = false
}

onMounted(() => {
  void settings.load()
})

useEscapeKey(closeMenu)

async function logout() {
  await auth.logout()
  await navigateTo('/auth')
}
</script>

<template>
  <div class="shell">
    <a href="#main-content" class="skip-link">Skip to main content</a>

    <div
      v-if="menuOpen"
      class="sidebar-backdrop"
      aria-hidden="true"
      @click="closeMenu"
    />

    <aside id="instructor-navigation" class="side" :class="{ 'is-open': menuOpen }">
      <div class="side-header">
        <NuxtLink to="/instructor/dashboard" class="brand">Turnly</NuxtLink>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>

      <nav aria-label="Instructor workspace" @click="closeMenu">
        <NuxtLink
          v-for="item in INSTRUCTOR_NAV_ITEMS"
          :key="item.to"
          :to="item.to"
          :exact-active-class="item.exact ? 'active' : undefined"
          :active-class="item.exact ? undefined : 'active'"
        >
          <component :is="ICONS[item.icon]" :size="18" />
          <span>{{ item.label }}</span>
        </NuxtLink>

        <button class="logout-link" type="button" @click="logout">
          <ArrowBigLeft :size="18" />
          <span>Logout</span>
        </button>
      </nav>

      <div class="side-profile">
        <div class="side-profile-avatar">
          <img v-if="avatar" :src="avatar" :alt="displayName" width="32" height="32" />
          <template v-else>{{ initials }}</template>
        </div>
        <div class="side-profile-meta">
          <strong>{{ displayName }}</strong>
          <small>Instructor</small>
        </div>
      </div>
    </aside>

    <main id="main-content" class="main" tabindex="-1">
      <LayoutTopbar :show-menu-button="true" @open-menu="menuOpen = true" />
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>
