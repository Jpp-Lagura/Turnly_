<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Bell, Search, Menu } from 'lucide-vue-next'
import NotificationModal from '~/components/layout/NotificationModal.vue'
import { useNotifications } from '~/composables/useNotifications'
import { useAuthStore } from '~/stores/auth'
import { useSettingsStore } from '~/stores/settings'

type TopbarUser = {
  name?: string
  role?: string
  initials?: string
  avatar?: string | null
}

const props = withDefaults(defineProps<{
  user?: TopbarUser | null
  notificationCount?: number | null
  searchPlaceholder?: string
  showMenuButton?: boolean
  menuOpen?: boolean
}>(), {
  user: null,
  notificationCount: null,
  searchPlaceholder: 'Search courses, assignments...',
  showMenuButton: false,
  menuOpen: false,
})

const emit = defineEmits<{ openMenu: [] }>()
const notificationsOpen = ref(false)
const notificationButton = ref<HTMLButtonElement | null>(null)
const notificationAnchor = ref<HTMLElement | null>(null)
const paletteOpen = ref(false)

const auth = useAuthStore()
const settings = useSettingsStore()
const notificationStore = useNotifications()
const profile = computed(() => props.user ?? auth.user ?? {})
const name = computed(() => profile.value.name || 'User')
const avatar = computed(() =>
  profile.value.avatar ??
  (String(settings.userId) === String(auth.user?.id) ? settings.saved.profile.avatar : null)
)
const initials = computed(() =>
  profile.value.initials ||
  name.value.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
)
const role = computed(() => {
  const value = profile.value.role
  if (!value) return ''
  return value.charAt(0).toUpperCase() + value.slice(1)
})
const effectiveNotificationCount = computed(() =>
  props.notificationCount != null ? props.notificationCount : notificationStore.unreadCount
)
const notificationLabel = computed(() =>
  effectiveNotificationCount.value > 0
    ? `Notifications, ${effectiveNotificationCount.value} unread`
    : 'Notifications'
)

function toggleNotifications() {
  notificationsOpen.value = !notificationsOpen.value
}

function closeNotifications() {
  notificationsOpen.value = false
  nextTick(() => notificationButton.value?.focus())
}

function closeNotificationsOnOutsideClick(event: PointerEvent) {
  if (!notificationsOpen.value) return
  const anchor = notificationAnchor.value
  if (!anchor) return
  const path = typeof event.composedPath === 'function' ? event.composedPath() : []
  if (path.includes(anchor)) return
  if (!(event.target instanceof Node) || !anchor.contains(event.target)) {
    notificationsOpen.value = false
  }
}

function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    notificationsOpen.value = false
    paletteOpen.value = !paletteOpen.value
  }
}

watch(
  () => auth.user?.id,
  (uid) => {
    if (uid != null) {
      void notificationStore.loadNotifications({ silent: true })
    }
  }
)

onMounted(() => {
  document.addEventListener('pointerdown', closeNotificationsOnOutsideClick)
  window.addEventListener('keydown', onGlobalKeydown)
  if (auth.user?.id != null) {
    void notificationStore.loadNotifications({ silent: true })
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeNotificationsOnOutsideClick)
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <header class="topbar">
    <button
      v-if="showMenuButton"
      class="topbar-hamburger"
      type="button"
      aria-label="Open navigation menu"
      :aria-expanded="menuOpen"
      @click="emit('openMenu')"
    >
      <Menu :size="22" />
    </button>

    <button
      type="button"
      class="search-box search-trigger"
      aria-haspopup="dialog"
      :aria-expanded="paletteOpen"
      aria-label="Open workspace search (Command or Control K)"
      @click="paletteOpen = true"
    >
      <Search :size="16" aria-hidden="true" />
      <span class="search-placeholder">{{ searchPlaceholder }}</span>
      <kbd aria-hidden="true">⌘ K</kbd>
    </button>

    <div class="topbar-right">
      <div ref="notificationAnchor" class="notification-anchor">
        <button
          ref="notificationButton"
          class="icon-btn"
          type="button"
          :aria-label="notificationLabel"
          aria-haspopup="dialog"
          :aria-expanded="notificationsOpen"
          aria-controls="notification-panel"
          @click="toggleNotifications"
        >
          <Bell :size="18" aria-hidden="true" />
          <span v-if="effectiveNotificationCount > 0" class="notif-count">{{ effectiveNotificationCount }}</span>
        </button>
        <Transition name="turnly-pop">
          <NotificationModal v-if="notificationsOpen" @close="closeNotifications" />
        </Transition>
      </div>

      <div class="user-chip">
        <div class="avatar">
          <img v-if="avatar" :src="avatar" :alt="name" width="32" height="32" />
          <template v-else>{{ initials }}</template>
        </div>
        <div class="user-info">
          <div class="user-name">{{ name }}</div>
          <div class="user-role">{{ role }}</div>
        </div>
      </div>
    </div>

    <LazyCommonCommandPalette :open="paletteOpen" @close="paletteOpen = false" />
  </header>
</template>

<style scoped>
.search-trigger {
  text-align: left;
  font-family: inherit;
}

.search-placeholder {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--color-text-muted, #556075);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar {
  overflow: hidden;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.notification-anchor {
  position: relative;
}

.notif-count {
  position: absolute;
  top: -4px;
  right: -5px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border: 2px solid #fff;
  border-radius: 9px;
  background: #0f172a;
  color: #fff;
  font-size: 9px;
  line-height: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

:root[data-theme="dark"] .notif-count {
  border-color: #151b28;
  background: #f1f3f9;
  color: #0d111a;
}

@media (max-width: 520px) {
  .avatar {
    overflow: hidden;
  }
  .notification-anchor {
    position: static;
  }
}
</style>
