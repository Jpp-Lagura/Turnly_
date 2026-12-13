<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import { AlertTriangle, FileText, Upload, X } from 'lucide-vue-next'
import {
  ALLOWED_SUBMISSION_ACCEPT,
  ALLOWED_SUBMISSION_LABEL,
  formatFileSize,
  validateSubmissionFile,
} from '~/utils/student-submission'

const props = defineProps({
  assignment: { type: Object, default: null },
  initialNote: { type: String, default: '' },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])

const modalRef = ref(null)
const fileInput = ref(null)
const selectedFile = shallowRef(null)
const note = ref('')
const isDragging = ref(false)

const isOpen = computed(() => Boolean(props.assignment))

const isResubmit = computed(() => {
  const st = String(props.assignment?.status || '').toLowerCase()
  return st === 'needs-revision' || st === 'needs revision'
})

const isOverdue = computed(() => {
  if (!props.assignment?.dueDate) return false
  const dueMs = new Date(props.assignment.dueDate).getTime()
  return Number.isFinite(dueMs) && Date.now() > dueMs
})

const formattedDue = computed(() => {
  const iso = props.assignment?.dueDate
  if (!iso) return 'TBA'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'TBA'
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
})

const selectedFilePreview = computed(() => {
  if (!selectedFile.value) return null
  const check = validateSubmissionFile(selectedFile.value)
  return {
    name: selectedFile.value.name,
    size: formatFileSize(selectedFile.value.size),
    valid: check.ok,
    warning: check.ok ? '' : check.codeLabel,
  }
})

function closeModal() {
  if (props.submitting) return
  emit('close')
}

useFocusTrap(modalRef, isOpen, {
  onClose: closeModal,
  initialFocusSelector: '#student-upload-dropzone',
})

watch(
  () => props.assignment,
  (next) => {
    if (next) {
      selectedFile.value = null
      note.value = props.initialNote || ''
      isDragging.value = false
    }
  },
  { immediate: true }
)

function onFilePicked(event) {
  const file = event.target.files?.[0] ?? null
  if (file) selectedFile.value = file
  event.target.value = ''
}

function onDrop(event) {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0] ?? null
  if (file) selectedFile.value = file
}

function clearSelectedFile() {
  if (props.submitting) return
  selectedFile.value = null
  fileInput.value?.focus()
}

function submitForm() {
  if (!props.assignment || props.submitting) return
  emit('submit', {
    file: selectedFile.value,
    note: note.value.trim(),
  })
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="assignment" class="sub-up-backdrop" @click.self="closeModal">
      <section
        ref="modalRef"
        class="sub-up-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sub-up-title"
        aria-describedby="sub-up-summary"
      >
        <div class="sub-up-head">
          <div>
            <span class="sub-up-eyebrow">
              {{ isResubmit ? 'Revision Upload' : 'Coursework Upload' }}
            </span>
            <h2 id="sub-up-title">
              {{ isResubmit ? 'Resubmit assignment' : 'Submit assignment' }}
            </h2>
          </div>
          <button
            type="button"
            class="sub-up-close"
            aria-label="Close submit assignment dialog"
            :disabled="submitting"
            @click="closeModal"
          >
            <X :size="18" aria-hidden="true" />
          </button>
        </div>

        <div id="sub-up-summary" class="sub-up-meta-card">
          <div class="sub-up-meta-top">
            <strong>{{ assignment.title }}</strong>
            <span v-if="assignment.courseCode" class="sub-up-course-pill">
              {{ assignment.courseCode }}
            </span>
          </div>
          <div class="sub-up-meta-sub">
            <span>Due {{ formattedDue }}</span>
            <span v-if="isOverdue" class="sub-up-late-tag">
              Past due · Will be marked Late
            </span>
          </div>
        </div>

        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          tabindex="-1"
          aria-hidden="true"
          :accept="ALLOWED_SUBMISSION_ACCEPT"
          @change="onFilePicked"
        >

        <div class="sub-up-field">
          <span class="sub-up-label">Coursework attachment</span>
          <button
            id="student-upload-dropzone"
            type="button"
            class="sub-up-dropzone"
            :class="{
              'is-dragging': isDragging,
              'has-file': selectedFilePreview && selectedFilePreview.valid,
              'has-warning': selectedFilePreview && !selectedFilePreview.valid,
            }"
            aria-describedby="sub-up-file-hint"
            :disabled="submitting"
            @click="fileInput?.click()"
            @dragenter.prevent="isDragging = true"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="onDrop"
          >
            <template v-if="selectedFilePreview">
              <div class="sub-up-file-icon" :class="{ 'is-warn': !selectedFilePreview.valid }">
                <AlertTriangle v-if="!selectedFilePreview.valid" :size="20" aria-hidden="true" />
                <FileText v-else :size="20" aria-hidden="true" />
              </div>
              <strong class="sub-up-file-name">{{ selectedFilePreview.name }}</strong>
              <span id="sub-up-file-hint" class="sub-up-hint">
                {{ selectedFilePreview.size }}
                <template v-if="!selectedFilePreview.valid">
                  · {{ selectedFilePreview.warning }}
                </template>
                · Click to replace
              </span>
            </template>

            <template v-else>
              <div class="sub-up-file-icon">
                <Upload :size="20" aria-hidden="true" />
              </div>
              <strong>Browse files or drag and drop here</strong>
              <span id="sub-up-file-hint" class="sub-up-hint">
                {{ ALLOWED_SUBMISSION_LABEL }} · Maximum 20 MB
              </span>
            </template>
          </button>

          <button
            v-if="selectedFilePreview"
            type="button"
            class="sub-up-clear-btn"
            :disabled="submitting"
            @click="clearSelectedFile"
          >
            Remove selected file
          </button>
        </div>

        <div class="sub-up-field">
          <label class="sub-up-label" for="student-submission-note">
            Note for instructor <span class="sub-up-optional">(optional)</span>
          </label>
          <textarea
            id="student-submission-note"
            v-model="note"
            class="sub-up-textarea"
            rows="3"
            :disabled="submitting"
            placeholder="Add version notes, assumptions, or context for your instructor..."
          />
        </div>

        <div class="sub-up-actions">
          <button
            type="button"
            class="sub-up-btn sub-up-btn--secondary"
            :disabled="submitting"
            @click="closeModal"
          >
            Cancel
          </button>
          <button
            type="button"
            class="sub-up-btn sub-up-btn--primary"
            :disabled="submitting"
            :aria-busy="submitting"
            @click="submitForm"
          >
            {{
              submitting
                ? 'Submitting...'
                : isResubmit
                  ? 'Resubmit assignment'
                  : 'Submit assignment'
            }}
          </button>
        </div>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.sub-up-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal, 90);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.54);
  backdrop-filter: blur(2px);
}

.sub-up-modal {
  width: min(100%, 480px);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 24px;
  border-radius: var(--radius-lg, 16px);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: var(--shadow-lg);
  font-family: var(--font-sans);
}

.sub-up-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.sub-up-eyebrow {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  margin-bottom: 4px;
}

.sub-up-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.sub-up-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: var(--radius-sm, 8px);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out);
}

.sub-up-close:hover:not(:disabled) {
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.sub-up-meta-card {
  padding: 12px 14px;
  margin-bottom: 18px;
  border-radius: var(--radius-md, 12px);
  border: 1px solid var(--color-border);
  background: var(--color-surface-subtle);
}

.sub-up-meta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.sub-up-meta-top strong {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text);
}

.sub-up-course-pill {
  padding: 2px 9px;
  border-radius: var(--radius-full, 9999px);
  background: var(--color-accent-soft);
  color: var(--color-accent);
  font-size: 11.5px;
  font-weight: 700;
}

.sub-up-meta-sub {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-muted);
}

.sub-up-late-tag {
  padding: 2px 8px;
  border-radius: var(--radius-full, 9999px);
  background: var(--color-warning-soft);
  color: var(--color-warning);
  font-size: 11px;
  font-weight: 600;
}

.sub-up-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}

.sub-up-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--color-text);
}

.sub-up-optional {
  font-weight: 400;
  color: var(--color-text-muted);
}

.sub-up-dropzone {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 22px 16px;
  border-radius: var(--radius-md, 12px);
  border: 1.5px dashed var(--color-border-strong);
  background: var(--color-surface-subtle);
  color: var(--color-text);
  font-family: inherit;
  text-align: center;
  cursor: pointer;
  transition:
    border-color var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);
}

.sub-up-dropzone:hover:not(:disabled),
.sub-up-dropzone.is-dragging {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.sub-up-dropzone.has-file {
  border-style: solid;
  border-color: var(--color-success);
  background: var(--color-success-soft);
}

.sub-up-dropzone.has-warning {
  border-style: solid;
  border-color: var(--color-danger);
  background: var(--color-danger-soft);
}

.sub-up-file-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--color-surface);
  color: var(--color-accent);
  box-shadow: var(--shadow-sm);
  margin-bottom: 2px;
}

.sub-up-dropzone.has-file .sub-up-file-icon {
  color: var(--color-success);
}

.sub-up-file-icon.is-warn {
  color: var(--color-danger);
}

.sub-up-dropzone strong {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--color-text);
  word-break: break-word;
}

.sub-up-hint {
  font-size: 12px;
  color: var(--color-text-muted);
}

.sub-up-clear-btn {
  align-self: flex-end;
  padding: 2px 4px;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.sub-up-clear-btn:hover:not(:disabled) {
  color: var(--color-danger);
  text-decoration: underline;
}

.sub-up-textarea {
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--radius-sm, 8px);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: 13px;
  line-height: 1.45;
  resize: vertical;
}

.sub-up-textarea::placeholder {
  color: var(--color-text-muted);
}

.sub-up-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.sub-up-btn {
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-sm, 8px);
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out), opacity var(--duration-fast) var(--ease-out);
}

.sub-up-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sub-up-btn--secondary {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.sub-up-btn--secondary:hover:not(:disabled) {
  background: var(--color-surface-subtle);
}

.sub-up-btn--primary {
  border: 1px solid transparent;
  background: var(--color-primary);
  color: var(--color-primary-contrast);
}

.sub-up-btn--primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

@media (max-width: 560px) {
  .sub-up-modal {
    padding: 20px 18px;
  }

  .sub-up-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .sub-up-btn {
    width: 100%;
    min-height: 44px;
  }
}
</style>
