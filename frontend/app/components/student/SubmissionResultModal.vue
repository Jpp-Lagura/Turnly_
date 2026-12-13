<script setup>
import { computed, ref } from 'vue'
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-vue-next'

const props = defineProps({
  result: { type: Object, default: null },
  hideViewSubmissions: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'retry', 'view-submissions'])

const modalRef = ref(null)
const isOpen = computed(() => Boolean(props.result))
const isSuccess = computed(() => props.result?.outcome === 'success')

const formattedTimestamp = computed(() => {
  const iso = props.result?.receipt?.submittedAt
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
})

function closeModal() {
  emit('close')
}

useFocusTrap(modalRef, isOpen, {
  onClose: closeModal,
  initialFocusSelector: '[data-primary-action]',
})
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="result" class="sub-res-backdrop" @click.self="closeModal">
      <section
        ref="modalRef"
        class="sub-res-modal"
        :class="isSuccess ? 'is-success' : 'is-denied'"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sub-res-title"
        aria-describedby="sub-res-desc"
      >
        <button
          type="button"
          class="sub-res-close"
          aria-label="Close submission status dialog"
          @click="closeModal"
        >
          <X :size="18" aria-hidden="true" />
        </button>

        <!-- Status Hero -->
        <div class="sub-res-hero">
          <div class="sub-res-icon-ring" :class="isSuccess ? 'is-success' : 'is-denied'">
            <CheckCircle2 v-if="isSuccess" :size="30" aria-hidden="true" />
            <XCircle v-else :size="30" aria-hidden="true" />
          </div>

          <span
            class="sub-res-badge"
            :class="
              !isSuccess
                ? 'tone-danger'
                : result.isLate
                  ? 'tone-warning'
                  : 'tone-success'
            "
          >
            {{ result.codeLabel }}
          </span>

          <h2 id="sub-res-title">{{ result.title }}</h2>
          <p id="sub-res-desc" class="sub-res-lead">{{ result.message }}</p>
        </div>

        <!-- SUCCESS RECEIPT CARD -->
        <div v-if="isSuccess && result.receipt" class="sub-res-card">
          <dl class="sub-res-dl">
            <div class="sub-res-row">
              <dt>Assignment</dt>
              <dd>{{ result.receipt.assignmentTitle }}</dd>
            </div>

            <div class="sub-res-row">
              <dt>Course</dt>
              <dd>{{ result.receipt.courseLabel }}</dd>
            </div>

            <div class="sub-res-row">
              <dt>Attached file</dt>
              <dd class="sub-res-file">
                <span>{{ result.receipt.fileName }}</span>
                <small v-if="result.receipt.fileSize" class="tabular-nums">
                  ({{ result.receipt.fileSize }})
                </small>
              </dd>
            </div>

            <div class="sub-res-row">
              <dt>Submitted</dt>
              <dd class="tabular-nums">{{ formattedTimestamp }}</dd>
            </div>

            <div class="sub-res-row">
              <dt>Status</dt>
              <dd>
                <span
                  class="sub-res-status-pill"
                  :class="result.isLate ? 'tone-warning' : 'tone-success'"
                >
                  <Clock v-if="result.isLate" :size="12" aria-hidden="true" />
                  <CheckCircle2 v-else :size="12" aria-hidden="true" />
                  {{ result.receipt.statusLabel }}
                </span>
              </dd>
            </div>

            <div v-if="result.receipt.note" class="sub-res-row is-note">
              <dt>Instructor note</dt>
              <dd>{{ result.receipt.note }}</dd>
            </div>
          </dl>
        </div>

        <!-- DENIED DETAILS CARD -->
        <div v-else class="sub-res-card is-denied-card" role="alert">
          <div
            v-if="result.assignmentTitle || result.fileName"
            class="sub-res-denied-context"
          >
            <div v-if="result.assignmentTitle" class="sub-res-context-item">
              <span>Assignment</span>
              <strong>
                {{ result.assignmentTitle }}
                <template v-if="result.courseCode"> · {{ result.courseCode }}</template>
              </strong>
            </div>
            <div v-if="result.fileName" class="sub-res-context-item">
              <span>Attempted file</span>
              <strong>
                {{ result.fileName }}
                <template v-if="result.fileSize"> ({{ result.fileSize }})</template>
              </strong>
            </div>
          </div>

          <div class="sub-res-guidance">
            <span class="sub-res-guidance-label">How to fix this</span>
            <p>{{ result.guidance }}</p>
          </div>
        </div>

        <!-- FOOTER ACTIONS -->
        <div class="sub-res-actions">
          <template v-if="isSuccess">
            <button
              v-if="!hideViewSubmissions"
              type="button"
              class="sub-res-btn sub-res-btn--secondary"
              @click="emit('view-submissions')"
            >
              <FileCheck2 :size="15" aria-hidden="true" />
              View in My Submissions
            </button>
            <button
              type="button"
              data-primary-action
              class="sub-res-btn sub-res-btn--primary"
              @click="closeModal"
            >
              Done
            </button>
          </template>

          <template v-else>
            <template v-if="result.canRetry">
              <button
                type="button"
                class="sub-res-btn sub-res-btn--secondary"
                @click="closeModal"
              >
                Close
              </button>
              <button
                type="button"
                data-primary-action
                class="sub-res-btn sub-res-btn--primary"
                @click="emit('retry')"
              >
                <RotateCcw :size="15" aria-hidden="true" />
                Try Again
              </button>
            </template>

            <button
              v-else
              type="button"
              data-primary-action
              class="sub-res-btn sub-res-btn--primary"
              @click="closeModal"
            >
              Close
            </button>
          </template>
        </div>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.sub-res-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal, 90);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(2px);
}

.sub-res-modal {
  position: relative;
  width: min(100%, 468px);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 28px 24px 24px;
  border-radius: var(--radius-lg, 16px);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: var(--shadow-lg);
  font-family: var(--font-sans);
}

.sub-res-modal.is-success {
  border-top: 4px solid var(--color-success);
}

.sub-res-modal.is-denied {
  border-top: 4px solid var(--color-danger);
}

.sub-res-close {
  position: absolute;
  top: 16px;
  right: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm, 8px);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out);
}

.sub-res-close:hover {
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.sub-res-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 20px;
}

.sub-res-icon-ring {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  margin-bottom: 12px;
}

.sub-res-icon-ring.is-success {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.sub-res-icon-ring.is-denied {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.sub-res-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--radius-full, 9999px);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.sub-res-badge.tone-success,
.sub-res-status-pill.tone-success {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.sub-res-badge.tone-warning,
.sub-res-status-pill.tone-warning {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.sub-res-badge.tone-danger {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.sub-res-hero h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.sub-res-lead {
  margin: 8px 0 0;
  max-width: 38ch;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--color-text-muted);
}

.sub-res-card {
  padding: 14px 16px;
  border-radius: var(--radius-md, 12px);
  border: 1px solid var(--color-border);
  background: var(--color-surface-subtle);
}

.sub-res-card.is-denied-card {
  border-color: var(--color-danger);
}

.sub-res-dl {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sub-res-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--color-border);
  font-size: 12.5px;
}

.sub-res-row:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.sub-res-row.is-note {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.sub-res-row dt {
  flex-shrink: 0;
  font-weight: 600;
  color: var(--color-text-muted);
}

.sub-res-row dd {
  margin: 0;
  font-weight: 600;
  color: var(--color-text);
  text-align: right;
  word-break: break-word;
}

.sub-res-row.is-note dd {
  text-align: left;
  font-weight: 450;
  color: var(--color-text-secondary);
  line-height: 1.45;
}

.sub-res-file {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.sub-res-file small {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.sub-res-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: var(--radius-full, 9999px);
  font-size: 11.5px;
  font-weight: 700;
}

.sub-res-denied-context {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--color-border);
}

.sub-res-context-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
}

.sub-res-context-item span {
  flex-shrink: 0;
  color: var(--color-text-muted);
  font-weight: 600;
}

.sub-res-context-item strong {
  color: var(--color-text);
  font-weight: 650;
  text-align: right;
  word-break: break-word;
}

.sub-res-guidance-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-danger);
  margin-bottom: 4px;
}

.sub-res-guidance p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text);
}

.sub-res-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
}

.sub-res-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-sm, 8px);
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out);
}

.sub-res-btn--secondary {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.sub-res-btn--secondary:hover {
  background: var(--color-surface-subtle);
}

.sub-res-btn--primary {
  border: 1px solid transparent;
  background: var(--color-primary);
  color: var(--color-primary-contrast);
}

.sub-res-btn--primary:hover {
  background: var(--color-primary-hover);
}

@media (max-width: 560px) {
  .sub-res-modal {
    padding: 24px 18px 20px;
  }

  .sub-res-row,
  .sub-res-context-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }

  .sub-res-row dd,
  .sub-res-context-item strong {
    text-align: left;
  }

  .sub-res-file {
    justify-content: flex-start;
  }

  .sub-res-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .sub-res-btn {
    width: 100%;
    min-height: 44px;
  }
}
</style>
