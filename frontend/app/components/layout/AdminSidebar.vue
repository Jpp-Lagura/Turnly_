<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  LayoutGrid,
  Users,
  BookOpen,
  Building2,
  Activity,
  BarChart3,
  ShieldCheck,
  Settings,
  ArrowBigLeft,
  X,
} from 'lucide-vue-next'
import { ADMIN_NAV_ITEMS } from '~/constants/navigation'
import { useSettingsStore } from '~/stores/settings'
import { initialsOf } from '~/utils/db'
import { hasPermission } from '~/utils/permissions'

const ICONS: Record<string, unknown> = {
  LayoutGrid,
  Users,
  BookOpen,
  Building2,
  Activity,
  BarChart3,
  ShieldCheck,
  Settings,
}

const auth = useAuthStore()
const settings = useSettingsStore()
const menuOpen = ref(false)
const route = useRoute()
const navigationRef = ref<HTMLElement | null>(null)
let previousOverflow = ''

const visibleNavItems = computed(() =>
  ADMIN_NAV_ITEMS.filter((item) => !item.permission || hasPermission(auth.user, item.permission))
)

const adminName = computed(() =>
  String(auth.user?.name || settings.saved.profile.displayName || 'Administrator').trim()
)
const adminInitials = computed(() => initialsOf(adminName.value))
const adminAvatar = computed(() =>
  String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null
)
const topbarUser = computed(() => ({
  name: adminName.value,
  role: 'Administrator',
  initials: adminInitials.value,
  avatar: adminAvatar.value,
}))

watch(() => route.fullPath, () => {
  closeMenu()
})

watch(menuOpen, async (open) => {
  if (import.meta.client) {
    document.body.style.overflow = open ? 'hidden' : previousOverflow
  }
  if (open) {
    await nextTick()
    navigationRef.value?.querySelector<HTMLButtonElement>('.mobile-menu-close')?.focus()
  }
})

function closeMenu() {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (import.meta.client) {
    nextTick(() => document.querySelector<HTMLButtonElement>('.topbar-hamburger')?.focus())
  }
}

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
  <div class="shell admin-shell">
    <a href="#main-content" class="skip-link">Skip to main content</a>

    <div v-if="menuOpen" class="sidebar-backdrop" aria-hidden="true" @click="closeMenu" />

    <aside
      id="admin-navigation"
      ref="navigationRef"
      class="side admin-side"
      :class="{ 'is-open': menuOpen }"
      :aria-label="menuOpen ? 'Mobile administration navigation' : undefined"
    >
      <div class="side-header">
        <NuxtLink to="/admin/dashboard" class="brand">Turnly</NuxtLink>
        <button class="mobile-menu-close" type="button" aria-label="Close navigation menu" @click="closeMenu">
          <X :size="20" />
        </button>
      </div>
      <p class="side-section-label">Administration</p>
      <nav aria-label="Administration workspace" @click="closeMenu">
        <NuxtLink
          v-for="item in visibleNavItems"
          :key="item.to"
          :to="item.to"
          :exact-active-class="item.exact ? 'active' : undefined"
          :active-class="item.exact ? undefined : 'active'"
        >
          <component :is="ICONS[item.icon] || LayoutGrid" :size="18" />
          <span>{{ item.label }}</span>
        </NuxtLink>

        <button class="logout-link" type="button" @click="logout">
          <ArrowBigLeft :size="18" />
          <span>Logout</span>
        </button>
      </nav>

      <div class="side-profile">
        <div class="side-profile-avatar">
          <img v-if="adminAvatar" :src="adminAvatar" :alt="adminName" width="32" height="32" />
          <template v-else>{{ adminInitials }}</template>
        </div>
        <div class="side-profile-meta">
          <strong>{{ adminName }}</strong>
          <small>Administrator</small>
        </div>
      </div>
    </aside>

    <main id="main-content" class="main" tabindex="-1">
      <LayoutTopbar
        :show-menu-button="true"
        :menu-open="menuOpen"
        :user="topbarUser"
        search-placeholder="Search users, actions, pages..."
        @open-menu="menuOpen = true"
      />
      <slot />
    </main>
  </div>
</template>

<style src="~/assets/css/sidebar-layout.css" scoped></style>
<style scoped>
.admin-side .brand { margin-bottom: 18px; }
.side-section-label {
  margin: 0 0 8px 4px;
  color: #64748b;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
:root[data-theme="dark"] .side-section-label { color: #8f9bb3; }
</style>
