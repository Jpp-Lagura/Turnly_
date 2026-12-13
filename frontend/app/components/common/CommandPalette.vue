<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  LayoutGrid,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-vue-next'
import { ADMIN_NAV_ITEMS, INSTRUCTOR_NAV_ITEMS, STUDENT_NAV_ITEMS } from '~/constants/navigation'
import { useSettingsStore } from '~/stores/settings'
import { apiFetch } from '~/utils/api'
import { logActivity } from '~/utils/activity-logs'
import { hasPermission } from '~/utils/permissions'

type PaletteItem = {
  id: string
  group: string
  label: string
  hint?: string
  icon: string
  to?: string
  action?: () => void
}

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const ICONS: Record<string, unknown> = {
  LayoutGrid,
  BookOpen,
  Building2,
  ClipboardList,
  FolderCheck,
  GraduationCap,
  Calendar,
  Settings,
  Users,
  BarChart3,
  Activity,
  ShieldCheck,
  Sun,
  Moon,
}

const auth = useAuthStore()
const settings = useSettingsStore()
const router = useRouter()
const route = useRoute()

const dialogRef = ref<HTMLElement | null>(null)
const query = ref('')
const activeIndex = ref(0)
const loadingRecords = ref(false)
const dynamicItems = ref<PaletteItem[]>([])
let fetchedForRole = ''

const isOpen = computed(() => props.open)
useFocusTrap(dialogRef, isOpen, {
  onClose: () => emit('close'),
  initialFocusSelector: '#cmd-palette-input',
})

const navItems = computed<PaletteItem[]>(() => {
  const role = auth.user?.role
  const raw =
    role === 'admin'
      ? ADMIN_NAV_ITEMS.filter((item) => !item.permission || hasPermission(auth.user, item.permission))
      : role === 'instructor'
        ? INSTRUCTOR_NAV_ITEMS
        : STUDENT_NAV_ITEMS

  return raw.map((item) => ({
    id: `nav-${item.to}`,
    group: 'Pages',
    label: item.label,
    hint: item.to,
    icon: item.icon,
    to: item.to,
  }))
})

const quickActions = computed<PaletteItem[]>(() => {
  const isDark = settings.saved.appearance.theme === 'dark'
  return [
    {
      id: 'act-theme',
      group: 'Preferences',
      label: isDark ? 'Switch to Light theme' : 'Switch to Dark theme',
      hint: 'Appearance',
      icon: isDark ? 'Sun' : 'Moon',
      action: () => settings.setTheme(isDark ? 'light' : 'dark'),
    },
  ]
})

async function loadWorkspaceRecords() {
  const role = auth.user?.role || ''
  if (!role || fetchedForRole === role) return
  loadingRecords.value = true
  try {
    if (role === 'admin') {
      const [users, courses, departments] = await Promise.all([
        apiFetch('users').catch(() => []),
        apiFetch('courses').catch(() => []),
        apiFetch('departments').catch(() => []),
      ])
      const mappedUsers: PaletteItem[] = (Array.isArray(users) ? users : []).slice(0, 12).map((u: any) => ({
        id: `usr-${u.id}`,
        group: 'Users',
        label: String(u.name || u.email || 'User'),
        hint: `${u.role || 'user'} · ${u.email || ''}`,
        icon: 'Users',
        to: '/admin/users',
      }))
      const mappedCourses: PaletteItem[] = (Array.isArray(courses) ? courses : []).map((c: any) => ({
        id: `crs-${c.id}`,
        group: 'Courses',
        label: `${c.code} · ${c.name}`,
        hint: c.semester || 'Academic term',
        icon: 'BookOpen',
        to: `/admin/courses?q=${encodeURIComponent(c.code || '')}`,
      }))
      const mappedDepartments: PaletteItem[] = (Array.isArray(departments) ? departments : []).map((d: any) => ({
        id: `dept-${d.departmentId ?? d.id}`,
        group: 'Departments',
        label: String(d.departmentName || d.name || 'Department'),
        hint: d.code ? `Code ${d.code}` : 'Academic department',
        icon: 'Building2',
        to: '/admin/departments',
      }))
      dynamicItems.value = [...mappedUsers, ...mappedCourses, ...mappedDepartments]
    } else if (role === 'instructor') {
      const [courses, assignments] = await Promise.all([
        apiFetch('courses').catch(() => []),
        apiFetch('assignments').catch(() => []),
      ])
      const mappedCourses: PaletteItem[] = (Array.isArray(courses) ? courses : []).map((c: any) => ({
        id: `icrs-${c.id}`,
        group: 'Courses',
        label: `${c.code} · ${c.name}`,
        hint: c.section ? `Section ${c.section}` : 'Course',
        icon: 'BookOpen',
        to: '/instructor/mycourses',
      }))
      const mappedAssigns: PaletteItem[] = (Array.isArray(assignments) ? assignments : []).map((a: any) => ({
        id: `iasg-${a.id}`,
        group: 'Assignments',
        label: String(a.title || 'Assignment'),
        hint: `${a.maxPoints ?? 100} pts`,
        icon: 'ClipboardList',
        to: '/instructor/submissions',
      }))
      dynamicItems.value = [...mappedCourses, ...mappedAssigns]
    } else {
      const [courses, assignments] = await Promise.all([
        apiFetch('courses').catch(() => []),
        apiFetch('assignments').catch(() => []),
      ])
      const mappedCourses: PaletteItem[] = (Array.isArray(courses) ? courses : []).map((c: any) => ({
        id: `scrs-${c.id}`,
        group: 'Courses',
        label: `${c.code} · ${c.name}`,
        hint: c.semester || 'Enrolled course',
        icon: 'BookOpen',
        to: `/student/courses/${c.id}`,
      }))
      const mappedAssigns: PaletteItem[] = (Array.isArray(assignments) ? assignments : []).map((a: any) => ({
        id: `sasg-${a.id}`,
        group: 'Assignments',
        label: String(a.title || 'Assignment'),
        hint: `${a.maxPoints ?? 100} pts`,
        icon: 'ClipboardList',
        to: '/student/assignments',
      }))
      dynamicItems.value = [...mappedCourses, ...mappedAssigns]
    }
    fetchedForRole = role
  } finally {
    loadingRecords.value = false
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      query.value = ''
      activeIndex.value = 0
      void loadWorkspaceRecords()
    }
  }
)

const filteredItems = computed<PaletteItem[]>(() => {
  const all = [...navItems.value, ...dynamicItems.value, ...quickActions.value]
  const q = query.value.trim().toLowerCase()
  if (!q) return all.slice(0, 14)
  return all.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q) ||
      String(item.hint || '').toLowerCase().includes(q)
  )
})

const groupedItems = computed(() => {
  const groups = new Map<string, Array<{ item: PaletteItem; flatIndex: number }>>()
  filteredItems.value.forEach((item, idx) => {
    const list = groups.get(item.group) || []
    list.push({ item, flatIndex: idx })
    groups.set(item.group, list)
  })
  return Array.from(groups.entries()).map(([name, entries]) => ({ name, entries }))
})

watch(filteredItems, () => {
  activeIndex.value = 0
})

function executeItem(item?: PaletteItem) {
  if (!item) return
  const q = query.value.trim()
  if (q && auth.user) {
    void logActivity({
      user: auth.user,
      activity_type: 'SEARCH',
      module: 'Command Palette',
      action: 'SEARCH',
      description: `Searched "${q}" and selected "${item.label}"`,
      reference_id: item.to || route.path,
    })
  }
  emit('close')
  if (item.action) {
    item.action()
  } else if (item.to && item.to !== route.fullPath) {
    void router.push(item.to)
  }
}

function onInputKeydown(event: KeyboardEvent) {
  const len = filteredItems.value.length
  if (!len) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % len
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + len) % len
  } else if (event.key === 'Enter') {
    event.preventDefault()
    executeItem(filteredItems.value[activeIndex.value])
  }
}
</script>

<template>
  <Transition name="turnly-modal">
    <div
      v-if="open"
      class="cmd-backdrop"
      @click.self="emit('close')"
    >
      <div
        ref="dialogRef"
        class="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Workspace quick search and navigation"
      >
        <div class="cmd-input-row">
          <Search :size="17" class="cmd-search-ico" aria-hidden="true" />
          <label for="cmd-palette-input" class="sr-only">Search pages, courses, assignments, and actions</label>
          <input
            id="cmd-palette-input"
            v-model="query"
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-results-listbox"
            :aria-activedescendant="filteredItems[activeIndex] ? `cmd-opt-${filteredItems[activeIndex].id}` : undefined"
            autocomplete="off"
            placeholder="Jump to a page, course, assignment, or action..."
            @keydown="onInputKeydown"
          >
          <button type="button" class="cmd-close-btn" aria-label="Close search dialog" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>

        <div
          id="cmd-results-listbox"
          class="cmd-results"
          role="listbox"
          :aria-busy="loadingRecords"
        >
          <div v-if="!filteredItems.length" class="cmd-empty" role="status">
            <p>No results matching <strong>"{{ query }}"</strong>.</p>
            <button type="button" class="cmd-clear-btn" @click="query = ''">Clear search</button>
          </div>

          <div v-for="group in groupedItems" :key="group.name" class="cmd-group">
            <div class="cmd-group-label">{{ group.name }}</div>
            <button
              v-for="entry in group.entries"
              :id="`cmd-opt-${entry.item.id}`"
              :key="entry.item.id"
              type="button"
              role="option"
              class="cmd-item"
              :class="{ 'is-active': entry.flatIndex === activeIndex }"
              :aria-selected="entry.flatIndex === activeIndex"
              @mouseenter="activeIndex = entry.flatIndex"
              @click="executeItem(entry.item)"
            >
              <span class="cmd-item-icon" aria-hidden="true">
                <component :is="ICONS[entry.item.icon] || LayoutGrid" :size="16" />
              </span>
              <span class="cmd-item-body">
                <strong>{{ entry.item.label }}</strong>
                <small v-if="entry.item.hint">{{ entry.item.hint }}</small>
              </span>
              <ArrowRight :size="14" class="cmd-item-arrow" aria-hidden="true" />
            </button>
          </div>
        </div>

        <footer class="cmd-footer">
          <span><kbd>↑</kbd> <kbd>↓</kbd> to navigate</span>
          <span><kbd>↵</kbd> to open</span>
          <span><kbd>Esc</kbd> to close</span>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.cmd-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal, 90);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: min(12vh, 88px) 16px 24px;
  background: rgba(15, 18, 34, 0.5);
  backdrop-filter: blur(3px);
}

.cmd-dialog {
  width: min(560px, 100%);
  max-height: min(520px, 78dvh);
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-lg, 16px);
  background: var(--color-surface, #ffffff);
  border: 1px solid var(--color-border, #e5e8f0);
  box-shadow: var(--shadow-lg, 0 20px 48px -12px rgba(15, 23, 42, 0.25));
  color: var(--color-text, #0f172a);
  overflow: hidden;
}

.cmd-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--color-border, #e5e8f0);
}

.cmd-search-ico {
  color: var(--color-text-muted, #525e73);
  flex-shrink: 0;
}

.cmd-input-row input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text, #0f172a);
  font: 500 14px var(--font-sans, Inter, sans-serif);
}

.cmd-input-row input::placeholder {
  color: var(--color-text-muted, #525e73);
}

.cmd-close-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: var(--color-surface-subtle, #f4f5fa);
  color: var(--color-text-muted, #525e73);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.cmd-close-btn:hover {
  color: var(--color-text, #0f172a);
}

.cmd-results {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.cmd-group + .cmd-group {
  margin-top: 8px;
}

.cmd-group-label {
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted, #525e73);
}

.cmd-item {
  width: 100%;
  min-height: 42px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--color-text, #0f172a);
  text-align: left;
  transition: background-color var(--duration-fast, 140ms) ease;
}

.cmd-item.is-active {
  background: var(--color-accent-soft, #eef2ff);
}

.cmd-item-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: var(--color-surface-subtle, #f4f5fa);
  color: var(--color-text-secondary, #334155);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.cmd-item.is-active .cmd-item-icon {
  color: var(--color-accent, #4f46e5);
}

.cmd-item-body {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.cmd-item-body strong {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cmd-item-body small {
  font-size: 11.5px;
  color: var(--color-text-muted, #525e73);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 45%;
}

.cmd-item-arrow {
  color: var(--color-text-muted, #525e73);
  opacity: 0;
  flex-shrink: 0;
  transition: opacity var(--duration-fast, 140ms) ease;
}

.cmd-item.is-active .cmd-item-arrow {
  opacity: 1;
  color: var(--color-accent, #4f46e5);
}

.cmd-empty {
  padding: 28px 16px;
  text-align: center;
  color: var(--color-text-muted, #525e73);
  font-size: 13px;
}

.cmd-empty p {
  margin: 0 0 10px;
}

.cmd-clear-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--color-border, #e5e8f0);
  background: var(--color-surface-subtle, #f4f5fa);
  color: var(--color-text, #0f172a);
  font-size: 12px;
  font-weight: 600;
}

.cmd-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-top: 1px solid var(--color-border, #e5e8f0);
  background: var(--color-surface-subtle, #f4f5fa);
  color: var(--color-text-muted, #525e73);
  font-size: 11.5px;
}

.cmd-footer kbd {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid var(--color-border, #e5e8f0);
  background: var(--color-surface, #ffffff);
  font: 600 10.5px var(--font-mono, monospace);
}
</style>
