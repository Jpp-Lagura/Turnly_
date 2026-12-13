<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  LayoutGrid,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
  BookOpen,
  ArrowBigLeft,
  X,
} from 'lucide-vue-next'
import { STUDENT_NAV_ITEMS } from '~/constants/navigation'
import { useSettingsStore } from '~/stores/settings'
import { initialsOf } from '~/utils/db'

const ICONS: Record<string, unknown> = {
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
const navigationRef = ref<HTMLElement | null>(null)
let previousOverflow = ''

const displayName = computed(() =>
  String(auth.user?.name || settings.saved.profile.displayName || 'Student').trim()
)
const initials = computed(() => initialsOf(displayName.value))
const avatar = computed(() =>
  String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null
)

watch(() => route.fullPath, () => {
  closeMenu()
})

function closeMenu() {
  if (!menuOpen.value) return
  menuOpen.value = false
  nextTick(() => document.querySelector<HTMLButtonElement>('.topbar-hamburger')?.focus())
}

watch(menuOpen, async (open) => {
  if (import.meta.client) document.body.style.overflow = open ? 'hidden' : previousOverflow
  if (open) {
    await nextTick()
    navigationRef.value?.querySelector<HTMLButtonElement>('.mobile-menu-close')?.focus()
  }
})

onMounted(() => {
  previousOverflow = document.body.style.overflow
  void settings.load()
})

onBeforeUnmount(() => {
  if (import.meta.client) document.body.style.overflow = previousOverflow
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

    <aside
      id="student-navigation"
      ref="navigationRef"
      class="side"
      :class="{ 'is-open': menuOpen }"
      :aria-label="menuOpen ? 'Mobile student navigation' : undefined"
    >
      <div class="side-header">
        <NuxtLink to="/student/dashboard" class="brand">Turnly</NuxtLink>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>

      <nav aria-label="Student workspace" @click="closeMenu">
        <NuxtLink
          v-for="item in STUDENT_NAV_ITEMS"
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
          <small>Student</small>
        </div>
      </div>
    </aside>

    <main id="main-content" class="main" tabindex="-1">
      <LayoutTopbar :show-menu-button="true" :menu-open="menuOpen" @open-menu="menuOpen = true" />
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>
