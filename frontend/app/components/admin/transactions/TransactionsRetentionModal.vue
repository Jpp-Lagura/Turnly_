<script setup>
import { computed, ref, watch } from 'vue'
import { Archive, Trash2, X } from 'lucide-vue-next'
import { useFocusTrap } from '~/composables/useFocusTrap'

const props = defineProps({
  open: { type: Boolean, default: false },
  retentionDays: { type: Number, required: true },
  autoArchive: { type: Boolean, default: false },
  eligibleCount: { type: Number, required: true },
  archivedCount: { type: Number, required: true },
  busy: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'save', 'archive-older', 'purge-archived'])

const modalRef = ref(null)
const isOpen = computed(() => props.open)
useFocusTrap(modalRef, isOpen, { onClose: () => emit('close'), initialFocusSelector: '#tx-retention-days' })

const localDays = ref(props.retentionDays)
const localAuto = ref(props.autoArchive)
const confirmPurge = ref(false)

const isDirty = computed(
  () => Number(localDays.value) !== props.retentionDays || Boolean(localAuto.value) !== Boolean(props.autoArchive)
)

watch(
  () => props.open,
  (nextOpen) => {
    if (nextOpen) {
      localDays.value = props.retentionDays
      localAuto.value = props.autoArchive
      confirmPurge.value = false
    }
  }
)

function saveSettings() {
  const days = Math.max(1, Math.min(3650, Math.round(Number(localDays.value) || 90)))
  localDays.value = days
  emit('save', { retentionDays: days, autoArchive: localAuto.value })
}
</script>

<template>
  <Transition name="turnly-drawer">
    <div v-if="open" class="tx-modal-backdrop" @click.self="emit('close')">
      <div ref="modalRef" class="tx-modal" role="dialog" aria-modal="true" aria-labelledby="tx-retention-title">
        <header class="tx-modal-head">
          <div>
            <h2 id="tx-retention-title">Activity Log Retention &amp; Archiving</h2>
            <p>Manage retention windows for the <code>activity_logs</code> JSON collection.</p>
          </div>
          <button type="button" class="tx-drawer-close" aria-label="Close retention modal" @click="emit('close')">
            <X :size="16" aria-hidden="true" />
          </button>
        </header>

        <div class="tx-modal-body">
          <div class="tx-retention-field">
            <label for="tx-retention-days">Retention Window (days)</label>
            <div class="tx-retention-input-row">
              <input
                id="tx-retention-days"
                v-model.number="localDays"
                type="number"
                min="1"
                max="3650"
                aria-describedby="tx-retention-hint"
              >
              <div class="tx-preset-pills" role="group" aria-label="Retention window presets">
                <button
                  v-for="preset in [30, 60, 90, 180, 365]"
                  :key="preset"
                  type="button"
                  :class="{ 'is-active': Number(localDays) === preset }"
                  :aria-pressed="Number(localDays) === preset"
                  @click="localDays = preset"
                >
                  {{ preset }}d
                </button>
              </div>
            </div>
            <small id="tx-retention-hint">
              Active records older than {{ localDays || 90 }} day{{ Number(localDays) === 1 ? '' : 's' }} can be archived using JSON DB PATCH operations.
            </small>
          </div>

          <label class="tx-checkbox-row">
            <input v-model="localAuto" type="checkbox">
            <span>Automatically archive expired activity records when loading this page</span>
          </label>

          <div class="tx-retention-actions-box">
            <div class="tx-retention-stat-row">
              <div>
                <strong>{{ eligibleCount }}</strong>
                <span>Active record{{ eligibleCount === 1 ? '' : 's' }} older than {{ retentionDays }} days</span>
              </div>
              <button
                type="button"
                class="tx-retention-btn"
                :disabled="busy || !eligibleCount"
                @click="emit('archive-older', Number(localDays) || retentionDays)"
              >
                <Archive :size="14" aria-hidden="true" />
                Archive Eligible
              </button>
            </div>

            <div class="tx-retention-stat-row">
              <div>
                <strong>{{ archivedCount }}</strong>
                <span>Archived record{{ archivedCount === 1 ? '' : 's' }} stored in <code>activity_logs</code></span>
              </div>
              <button
                v-if="!confirmPurge"
                type="button"
                class="tx-retention-btn is-danger"
                :disabled="busy || !archivedCount"
                @click="confirmPurge = true"
              >
                <Trash2 :size="14" aria-hidden="true" />
                Purge Archived
              </button>
              <div v-else class="tx-confirm-pair">
                <button type="button" class="tx-retention-btn" :disabled="busy" @click="confirmPurge = false">
                  Cancel
                </button>
                <button
                  type="button"
                  class="tx-retention-btn is-danger-solid"
                  :disabled="busy"
                  @click="emit('purge-archived'); confirmPurge = false"
                >
                  Confirm Delete ({{ archivedCount }})
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer class="tx-modal-foot">
          <span v-if="isDirty" class="tx-unsaved-note" role="status">Unsaved policy changes</span>
          <div class="tx-modal-foot-btns">
            <button type="button" class="tx-drawer-secondary" @click="emit('close')">Cancel</button>
            <button type="button" class="tx-drawer-primary" :disabled="busy" @click="saveSettings">
              Save Retention Policy
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Transition>
</template>
