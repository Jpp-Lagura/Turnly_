<script setup>
import { computed, ref } from 'vue'
import { AlertTriangle, CheckCircle2, Clock, Fingerprint, GitCompareArrows, Shield, User, X } from 'lucide-vue-next'
import { buildBeforeAfterRows } from '~/utils/audit-logs'

const props = defineProps({
  entry: { type: Object, default: null },
  relatedEvents: { type: Array, default: () => [] },
  integrityStatus: { type: Object, default: null },
  formatDateTime: { type: Function, required: true },
  formatTimeOnly: { type: Function, required: true },
  statusClass: { type: Function, required: true },
})

const emit = defineEmits(['close', 'select-related'])
const drawerRef = ref(null)
const isOpen = computed(() => Boolean(props.entry))
useFocusTrap(drawerRef, isOpen, { onClose: () => emit('close') })

const diffRows = computed(() => {
  if (!props.entry) return []
  return buildBeforeAfterRows(props.entry.old_values, props.entry.new_values)
})
</script>

<template>
  <Transition name="turnly-drawer">
    <div v-if="entry" class="al-drawer-backdrop" @click.self="emit('close')">
      <aside ref="drawerRef" class="al-drawer al-drawer--wide" role="dialog" aria-modal="true" aria-labelledby="al-drawer-title">
        <header class="al-drawer-head">
          <div>
            <span class="al-drawer-id">{{ entry.id }} · {{ entry.event_id }}<template v-if="entry.correlation_id"> · {{ entry.correlation_id }}</template></span>
            <h2 id="al-drawer-title">{{ entry.action }}</h2>
          </div>
          <div class="al-drawer-head-right">
            <span class="al-pill" :class="statusClass(entry.status)">
              <i /> {{ entry.status }}
            </span>
            <button type="button" class="al-drawer-close" aria-label="Close audit details" @click="emit('close')">
              <X :size="16" />
            </button>
          </div>
        </header>

        <div class="al-drawer-body">
          <div class="al-drawer-grid">
            <div class="al-fact-box">
              <div class="al-fact-kicker"><User :size="12" /> Actor</div>
              <strong>{{ entry.actor_username }}</strong>
              <small>{{ entry.actor_role }}<template v-if="entry.actor_id"> · ID: {{ entry.actor_id }}</template></small>
            </div>

            <div class="al-fact-box">
              <div class="al-fact-kicker"><Clock :size="12" /> Timestamp</div>
              <strong>{{ formatDateTime(entry.timestamp) }}</strong>
              <small class="al-mono">{{ entry.timestamp }}</small>
            </div>

            <div class="al-fact-box">
              <div class="al-fact-kicker"><Shield :size="12" /> Category &amp; Target</div>
              <strong>{{ entry.event_category }}</strong>
              <small>{{ entry.target_type }}<template v-if="entry.target_id"> · Target ID: {{ entry.target_id }}</template></small>
            </div>

            <div class="al-fact-box">
              <div class="al-fact-kicker"><Fingerprint :size="12" /> Network &amp; Correlation</div>
              <strong>{{ entry.ip_address || 'Unavailable (client-side)' }}</strong>
              <small class="al-mono">Correlation: {{ entry.correlation_id || '—' }}</small>
            </div>
          </div>

          <!-- Before & After Comparison -->
          <section class="al-drawer-section">
            <div class="al-section-head">
              <h3><GitCompareArrows :size="13" /> Before &amp; After Comparison</h3>
              <span>{{ diffRows.length }} field{{ diffRows.length === 1 ? '' : 's' }}</span>
            </div>

            <div v-if="!diffRows.length" class="al-empty-diff">
              No structured before/after field values were recorded for this event.
            </div>
            <div v-else class="al-diff-table-wrap">
              <table class="al-diff-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Before (old_values)</th>
                    <th>After (new_values)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in diffRows" :key="row.field" :class="`is-${row.changeType}`">
                    <td class="al-diff-field">
                      <span>{{ row.field }}</span>
                      <small>{{ row.changeType }}</small>
                    </td>
                    <td class="al-diff-old">{{ row.before }}</td>
                    <td class="al-diff-new">{{ row.after }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Integrity Hash Chain Metadata -->
          <section class="al-drawer-section">
            <h3>Hash Chain Metadata (Client-side Consistency Check)</h3>
            <div class="al-hash-box">
              <div v-if="integrityStatus" class="al-hash-status-row">
                <span v-if="integrityStatus.status === 'verified'" class="al-hash-chip is-ok">
                  <CheckCircle2 :size="12" /> Verified Consistent
                </span>
                <span v-else-if="integrityStatus.status === 'mismatch'" class="al-hash-chip is-bad">
                  <AlertTriangle :size="12" /> Hash / Chain Mismatch
                </span>
                <span v-else class="al-hash-chip">Not Verified</span>
                <small>{{ integrityStatus.reason }}</small>
              </div>
              <dl class="al-hash-dl">
                <dt>previous_hash</dt>
                <dd class="al-mono">{{ entry.previous_hash || '—' }}</dd>
                <dt>integrity_hash</dt>
                <dd class="al-mono">{{ entry.integrity_hash || '—' }}</dd>
              </dl>
            </div>
          </section>

          <!-- Related Audit History -->
          <section v-if="relatedEvents.length > 1" class="al-drawer-section">
            <h3>Audit Event History for Target ({{ relatedEvents.length }})</h3>
            <ol class="al-timeline">
              <li
                v-for="item in relatedEvents"
                :key="item.id"
                class="al-timeline-item"
                :class="{ 'is-current': item.id === entry.id }"
              >
                <span class="al-timeline-dot" :class="statusClass(item.status)" aria-hidden="true" />
                <button
                  type="button"
                  class="al-timeline-content al-timeline-btn"
                  @click="emit('select-related', item)"
                >
                  <div class="al-timeline-top">
                    <strong>{{ item.action }}</strong>
                    <time>{{ formatTimeOnly(item.timestamp) }}</time>
                  </div>
                  <p>{{ item.event_category }} · by {{ item.actor_username }}</p>
                  <small>{{ item.id }} · {{ item.status }}</small>
                </button>
              </li>
            </ol>
          </section>
        </div>

        <footer class="al-drawer-foot">
          <button type="button" @click="emit('close')">Close</button>
        </footer>
      </aside>
    </div>
  </Transition>
</template>
