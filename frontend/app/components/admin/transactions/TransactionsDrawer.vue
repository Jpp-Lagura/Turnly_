<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Filter,
  Layers,
  X,
} from 'lucide-vue-next'
import { useFocusTrap } from '~/composables/useFocusTrap'

const props = defineProps({
  activity: { type: Object, default: null },
  userHistory: { type: Array, required: true },
  positionIndex: { type: Number, default: -1 },
  totalFiltered: { type: Number, default: 0 },
  canManageRetention: { type: Boolean, default: false },
  archiving: { type: Boolean, default: false },
  formatDateTime: { type: Function, required: true },
  formatTimeOnly: { type: Function, required: true },
  actionClass: { type: Function, required: true },
  roleClass: { type: Function, default: () => 'is-student' },
})

const emit = defineEmits([
  'close',
  'step',
  'pivot-user',
  'pivot-module',
  'toggle-archive',
  'select-related',
])

const closeButton = ref(null)
const drawer = ref(null)
const copiedKey = ref('')
let copyTimer = null

const isOpen = computed(() => Boolean(props.activity))
const hasPrev = computed(() => props.positionIndex > 0)
const hasNext = computed(() => props.positionIndex >= 0 && props.positionIndex < props.totalFiltered - 1)

useFocusTrap(drawer, isOpen, {
  initialFocus: closeButton,
  onClose: () => emit('close'),
})

function initialsOf(username) {
  const clean = String(username || '').trim()
  if (!clean) return '?'
  const parts = clean.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return clean.slice(0, 2).toUpperCase()
}

async function copyValue(key, text) {
  if (!text || !navigator?.clipboard) return
  try {
    await navigator.clipboard.writeText(String(text))
    copiedKey.value = key
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedKey.value = ''
    }, 1800)
  } catch {
    // Clipboard unavailable
  }
}

function copyJsonRecord() {
  if (!props.activity) return
  void copyValue('json', JSON.stringify(props.activity, null, 2))
}

function onDrawerShortcut(event) {
  if (!props.activity) return
  if (event.key === '[' && hasPrev.value) {
    event.preventDefault()
    emit('step', -1)
  } else if (event.key === ']' && hasNext.value) {
    event.preventDefault()
    emit('step', 1)
  }
}

onMounted(() => window.addEventListener('keydown', onDrawerShortcut))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onDrawerShortcut)
  clearTimeout(copyTimer)
})
</script>

<template>
  <Transition name="turnly-drawer">
    <div v-if="activity" class="tx-drawer-backdrop" @click.self="emit('close')">
      <aside
        ref="drawer"
        class="tx-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-drawer-title"
      >
        <header class="tx-drawer-head">
          <div class="tx-drawer-head-left">
            <div class="tx-drawer-eyebrow">
              <span class="tx-drawer-id">{{ activity.id }}</span>
              <span v-if="positionIndex >= 0 && totalFiltered > 0" class="tx-drawer-pos">
                {{ positionIndex + 1 }} of {{ totalFiltered }}
              </span>
              <span v-if="activity.archived" class="tx-archived-tag">Archived</span>
            </div>
            <h2 id="tx-drawer-title">{{ activity.module }}</h2>
          </div>

          <div class="tx-drawer-head-right">
            <div v-if="positionIndex >= 0 && totalFiltered > 1" class="tx-stepper" role="group" aria-label="Step between activities">
              <button
                type="button"
                class="tx-step-btn"
                :disabled="!hasPrev"
                aria-label="Previous activity ([)"
                title="Previous activity ([)"
                @click="emit('step', -1)"
              >
                <ChevronLeft :size="15" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="tx-step-btn"
                :disabled="!hasNext"
                aria-label="Next activity (])"
                title="Next activity (])"
                @click="emit('step', 1)"
              >
                <ChevronRight :size="15" aria-hidden="true" />
              </button>
            </div>

            <button
              ref="closeButton"
              type="button"
              class="tx-drawer-close"
              aria-label="Close activity details drawer"
              @click="emit('close')"
            >
              <X :size="16" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div class="tx-drawer-body">
          <!-- Summary Banner -->
          <section class="tx-drawer-hero" aria-label="Activity summary">
            <div class="tx-drawer-hero-top">
              <span class="tx-action-pill" :class="actionClass(activity.action)">
                {{ activity.action }}
              </span>
              <span class="tx-mono-tag">{{ activity.activity_type }}</span>
            </div>
            <p class="tx-drawer-desc">{{ activity.description }}</p>
            <div class="tx-drawer-time-row">
              <strong>{{ formatDateTime(activity.timestamp) }}</strong>
              <code class="tx-iso">{{ activity.timestamp }}</code>
            </div>
          </section>

          <!-- Actor & Quick Investigation Pivots -->
          <section class="tx-drawer-section" aria-label="User context and quick filters">
            <h3>Actor &amp; Quick Filters</h3>
            <div class="tx-actor-card">
              <div class="tx-actor-card-top">
                <span class="tx-user-avatar tx-user-avatar--lg" :class="roleClass(activity.user_role)" aria-hidden="true">
                  {{ initialsOf(activity.username) }}
                </span>
                <div class="tx-actor-card-info">
                  <div class="tx-actor-top">
                    <strong>{{ activity.username }}</strong>
                    <span class="tx-role-chip" :class="roleClass(activity.user_role)">{{ activity.user_role }}</span>
                  </div>
                  <small class="tx-mono">User ID: {{ activity.user_id || '—' }}</small>
                </div>
              </div>

              <div class="tx-pivot-actions">
                <button
                  type="button"
                  class="tx-pivot-btn"
                  @click="emit('pivot-user', activity.username)"
                >
                  <Filter :size="12" aria-hidden="true" />
                  Filter by {{ activity.username }}
                </button>
                <button
                  type="button"
                  class="tx-pivot-btn"
                  @click="emit('pivot-module', activity.module)"
                >
                  <Layers :size="12" aria-hidden="true" />
                  Filter {{ activity.module }}
                </button>
              </div>
            </div>
          </section>

          <!-- Structured Record Metadata -->
          <section class="tx-drawer-section">
            <div class="tx-section-head-row">
              <h3>Record Metadata</h3>
              <button
                type="button"
                class="tx-copy-json-btn"
                @click="copyJsonRecord"
              >
                <Check v-if="copiedKey === 'json'" :size="12" aria-hidden="true" />
                <Copy v-else :size="12" aria-hidden="true" />
                <span aria-live="polite">{{ copiedKey === 'json' ? 'Copied JSON' : 'Copy JSON' }}</span>
              </button>
            </div>

            <dl class="tx-dl">
              <dt>Activity ID</dt>
              <dd class="tx-dd-copy">
                <code class="tx-mono">{{ activity.id }}</code>
                <button
                  type="button"
                  class="tx-inline-copy"
                  :aria-label="`Copy activity ID ${activity.id}`"
                  @click="copyValue('id', activity.id)"
                >
                  <Check v-if="copiedKey === 'id'" :size="12" aria-hidden="true" />
                  <Copy v-else :size="12" aria-hidden="true" />
                </button>
              </dd>

              <dt>Module</dt>
              <dd>{{ activity.module }}</dd>

              <dt>Activity Type</dt>
              <dd><code class="tx-mono">{{ activity.activity_type }}</code></dd>

              <dt>Action</dt>
              <dd><code class="tx-mono">{{ activity.action }}</code></dd>

              <dt>Reference ID</dt>
              <dd class="tx-dd-copy">
                <code class="tx-mono">{{ activity.reference_id || '—' }}</code>
                <button
                  v-if="activity.reference_id"
                  type="button"
                  class="tx-inline-copy"
                  :aria-label="`Copy reference ID ${activity.reference_id}`"
                  @click="copyValue('ref', activity.reference_id)"
                >
                  <Check v-if="copiedKey === 'ref'" :size="12" aria-hidden="true" />
                  <Copy v-else :size="12" aria-hidden="true" />
                </button>
              </dd>

              <dt>Retention</dt>
              <dd>
                {{ activity.archived ? `Archived (${formatDateTime(activity.archived_at)})` : 'Active collection' }}
              </dd>
            </dl>
          </section>

          <!-- Chronological User History -->
          <section v-if="userHistory.length" class="tx-drawer-section">
            <div class="tx-timeline-head">
              <h3>Recent Activity by {{ activity.username }}</h3>
              <span>{{ userHistory.length }} {{ userHistory.length === 1 ? 'event' : 'events' }}</span>
            </div>

            <ol class="tx-timeline">
              <li
                v-for="item in userHistory"
                :key="item.id"
                class="tx-timeline-item"
                :class="{ 'is-current': item.id === activity.id }"
              >
                <span
                  class="tx-timeline-dot"
                  :class="actionClass(item.action)"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  class="tx-timeline-content tx-timeline-btn"
                  :aria-current="item.id === activity.id ? 'true' : undefined"
                  @click="emit('select-related', item)"
                >
                  <div class="tx-timeline-top">
                    <div class="tx-timeline-title-wrap">
                      <strong>{{ item.module }} · {{ item.action }}</strong>
                      <span v-if="item.id === activity.id" class="tx-current-pill">Current</span>
                    </div>
                    <time :datetime="item.timestamp">{{ formatTimeOnly(item.timestamp) }}</time>
                  </div>
                  <p>{{ item.description }}</p>
                  <small>
                    {{ item.id }}
                    <template v-if="item.reference_id"> · Ref: {{ item.reference_id }}</template>
                  </small>
                </button>
              </li>
            </ol>
          </section>
        </div>

        <footer class="tx-drawer-foot tx-drawer-foot--between">
          <button
            v-if="canManageRetention"
            type="button"
            class="tx-drawer-secondary"
            :disabled="archiving"
            @click="emit('toggle-archive', activity)"
          >
            <ArchiveRestore v-if="activity.archived" :size="14" aria-hidden="true" />
            <Archive v-else :size="14" aria-hidden="true" />
            {{ activity.archived ? 'Restore to Active' : 'Archive Record' }}
          </button>
          <span v-else />
          <button type="button" class="tx-drawer-primary" @click="emit('close')">Done</button>
        </footer>
      </aside>
    </div>
  </Transition>
</template>
