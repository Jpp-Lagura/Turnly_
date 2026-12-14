<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  assignment: { type: Object, default: null },
  submitFn: { type: Function, required: true },
  storeError: { type: String, default: null },
})

const emit = defineEmits(['close'])

const MAX_FILE_SIZE = 20 * 1024 * 1024
const ALLOWED_EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'zip']
const DUE_FULL = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }

const fmtDue = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', DUE_FULL) : '—'

const modalRef = ref(null)
const submissionFile = ref(null)
const submissionComment = ref('')
const submissionError = ref('')
const submitting = ref(false)
const fileInput = ref(null)

const isOpen = computed(() => Boolean(props.assignment))

function closeModal() {
  if (submitting.value) return
  emit('close')
}

useFocusTrap(modalRef, isOpen, {
  onClose: closeModal,
  initialFocusSelector: '#submit-dropzone-btn',
})

watch(
  () => props.assignment,
  () => {
    submissionFile.value = null
    submissionComment.value = ''
    submissionError.value = ''
  }
)

function validateAndSetFile(file) {
  submissionError.value = ''
  submissionFile.value = null
  if (!file) return
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ALLOWED_EXT.includes(ext)) {
    submissionError.value = 'Unsupported file format. Attach a PDF, DOC(X), PPT(X), JPG, PNG, or ZIP file.'
    return
  }
  if (file.size > MAX_FILE_SIZE) {
    submissionError.value = 'File exceeds the 20 MB limit. Compress the file or choose a smaller attachment.'
    return
  }
  submissionFile.value = file
}

function setSubmissionFile(event) {
  validateAndSetFile(event.target.files?.[0])
  event.target.value = ''
}

function onFileDrop(event) {
  validateAndSetFile(event.dataTransfer?.files?.[0])
}

async function confirmSubmission() {
  if (!props.assignment || submitting.value) return
  if (!submissionFile.value) {
    submissionError.value = 'Attach your coursework file before submitting.'
    document.getElementById('submit-dropzone-btn')?.focus()
    return
  }
  submitting.value = true
  submissionError.value = ''
  try {
    await props.submitFn(
      props.assignment.id,
      submissionFile.value,
      submissionComment.value.trim()
    )
    if (props.storeError) {
      submissionError.value = props.storeError
    } else {
      emit('close')
    }
  } catch (e) {
    submissionError.value = e?.message || 'Submission failed. Check your connection and try again.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="assignment" class="modal-backdrop" @click.self="closeModal">
      <section
        ref="modalRef"
        class="submit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-title"
      >
        <h2 id="submit-title">Submit assignment</h2>

        <p class="submit-summary">
          {{ assignment.title }}
          · {{ assignment.courseCode }}
          · Due {{ fmtDue(assignment.dueDate) }}
        </p>

        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          tabindex="-1"
          aria-hidden="true"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip"
          @change="setSubmissionFile"
        >

        <button
          id="submit-dropzone-btn"
          type="button"
          class="submission-dropzone"
          :class="{ 'has-file': submissionFile, 'has-error': submissionError }"
          :aria-invalid="Boolean(submissionError)"
          :aria-describedby="submissionError ? 'submission-file-error' : 'submission-file-hint'"
          @click="fileInput?.click()"
          @dragover.prevent
          @drop.prevent="onFileDrop"
        >
          <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
            <path d="M5 14.5v3A2.5 2.5 0 005.5 20h13a2.5 2.5 0 002.5-2.5v-3" />
          </svg>

          <template v-if="submissionFile">
            <strong>{{ submissionFile.name }}</strong>
            <span id="submission-file-hint">{{ Math.max(1, Math.round(submissionFile.size / 1024)) }} KB selected · Click to replace</span>
          </template>
          <template v-else>
            <strong>Browse files or drag and drop here</strong>
            <span id="submission-file-hint">PDF, DOC, DOCX, PPTX, JPG, PNG, ZIP · Max 20 MB</span>
          </template>
        </button>

        <p v-if="submissionError" id="submission-file-error" class="submission-error" role="alert">
          {{ submissionError }}
        </p>

        <label class="submission-comments" for="submission-comments">Note for instructor (optional)</label>
        <textarea
          id="submission-comments"
          v-model="submissionComment"
          placeholder="Add context or version notes for your instructor..."
          rows="2"
        />

        <button
          class="btn-submit submit-confirm"
          type="button"
          :disabled="submitting"
          :aria-busy="submitting"
          @click="confirmSubmission"
        >
          {{ submitting ? 'Submitting assignment...' : 'Submit assignment' }}
        </button>

        <button class="btn-view cancel-btn" type="button" :disabled="submitting" @click="closeModal">
          Cancel
        </button>
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal, 90);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.5);
}
.submission-dropzone {
  width: 100%;
  font-family: inherit;
  cursor: pointer;
}
.submission-dropzone.has-error {
  border-color: var(--color-danger, #b42318);
}
.submission-error {
  margin: 8px 0 0;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--color-danger, #b42318);
}
.btn-submit:disabled,
.cancel-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.cancel-btn {
  width: 100%;
  margin-top: 10px;
}
</style>
