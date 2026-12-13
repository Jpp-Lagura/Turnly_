<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { Download, FileText, X } from 'lucide-vue-next'
import { buildSubmissionPdfBlob } from '~/utils/pdf'
import { useFocusTrap } from '~/composables/useFocusTrap'

const props = defineProps({
  open: { type: Boolean, default: false },
  fileName: { type: String, default: '' },
  studentName: { type: String, default: '' },
  title: { type: String, default: '' },
  courseCode: { type: String, default: '' },
  submittedAt: { type: String, default: '' },
  size: { type: String, default: '' },
  pages: { type: [Number, String], default: 1 },
  note: { type: String, default: '' }
})

const emit = defineEmits(['close'])

const modalRef = ref(null)
const closeBtnRef = ref(null)
const isOpen = computed(() => Boolean(props.open))

useFocusTrap(modalRef, isOpen, {
  initialFocus: closeBtnRef,
  onClose: () => emit('close')
})

const pdfUrl = ref('')

function revokeUrl() {
  if (pdfUrl.value) {
    URL.revokeObjectURL(pdfUrl.value)
    pdfUrl.value = ''
  }
}

watch(
  () => [props.open, props.fileName, props.studentName],
  ([isOpen]) => {
    revokeUrl()
    if (!isOpen || !props.fileName || !import.meta.client) return
    const blob = buildSubmissionPdfBlob({
      title: props.title || 'Submission Document',
      studentName: props.studentName || 'Student',
      courseCode: props.courseCode,
      submittedAt: props.submittedAt,
      fileName: props.fileName,
      size: props.size,
      pages: props.pages,
      note: props.note
    })
    pdfUrl.value = URL.createObjectURL(blob)
  },
  { immediate: true }
)

onBeforeUnmount(revokeUrl)

function downloadFile() {
  if (!pdfUrl.value) return
  const link = Object.assign(document.createElement('a'), {
    href: pdfUrl.value,
    download: props.fileName || 'submission.pdf'
  })
  document.body.appendChild(link)
  link.click()
  link.remove()
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="open" class="tl-overlay tl-pdf-overlay" @click.self="emit('close')">
    <div ref="modalRef" class="tl-modal tl-pdf-modal" role="dialog" aria-modal="true" :aria-label="`Preview ${fileName}`">
      <div class="tl-pdf-head">
        <div class="tl-pdf-title">
          <span class="tl-pdf-ic"><FileText :size="16" /></span>
          <div>
            <h3>{{ fileName }}</h3>
            <small>
              {{ studentName }}
              <template v-if="size"> · {{ size }}</template>
              <template v-if="pages"> · {{ pages }} page{{ Number(pages) === 1 ? '' : 's' }}</template>
            </small>
          </div>
        </div>
        <div class="tl-pdf-actions">
          <button type="button" class="tl-btn tl-btn-sm" @click="downloadFile">
            <Download :size="13" /> Download
          </button>
          <button ref="closeBtnRef" type="button" class="tl-icon-btn" aria-label="Close PDF viewer" @click="emit('close')">
            <X :size="18" />
          </button>
        </div>
      </div>

      <div class="tl-pdf-body">
        <iframe
          v-if="pdfUrl"
          :src="pdfUrl"
          :title="fileName"
          class="tl-pdf-frame"
        />
      </div>
    </div>
    </div>
  </Transition>
</template>

<style scoped>
.tl-pdf-overlay {
  z-index: 80;
}

.tl-pdf-modal {
  width: min(920px, 100%);
  height: min(86vh, 820px);
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.tl-pdf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--tl-border);
  background: var(--tl-card);
}

.tl-pdf-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tl-pdf-title > div {
  min-width: 0;
}

.tl-pdf-title h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tl-pdf-title small {
  display: block;
  font-size: 11px;
  color: var(--tl-muted);
}

.tl-pdf-ic {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--tl-soft);
  color: var(--tl-ink);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.tl-pdf-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.tl-pdf-body {
  flex: 1;
  min-height: 0;
  background: #2b2f3a;
}

.tl-pdf-frame {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
}

@media (max-width: 640px) {
  .tl-pdf-modal {
    height: 90vh;
  }

  .tl-pdf-head {
    padding: 12px 14px;
  }

  .tl-pdf-actions .tl-btn span,
  .tl-pdf-actions .tl-btn {
    padding: 0 10px;
  }
}
</style>
