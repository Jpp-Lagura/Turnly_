<script>
export function sanitizePreviewHtml(raw = '') {
  return String(raw || '')
    .replace(/<(script|iframe|object|embed|style|form|input|button)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|form|input|button)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, dq, sq) => {
      const target = String(dq ?? sq ?? '').trim()
      return /^(https?:|mailto:)/i.test(target) ? full : ' href="#"'
    })
    .replace(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, dq, sq) => {
      const target = String(dq ?? sq ?? '').trim()
      return /^data:image\/(png|jpeg|jpg|gif|webp|bmp);base64,/i.test(target) ? full : ''
    })
}
</script>

<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { AlertCircle, Download, FileArchive, FileText, Loader2, RefreshCw, X } from 'lucide-vue-next'
import { apiFetch } from '~/utils/api'
import { downloadBlob } from '~/utils/download'
import { buildSubmissionPdfBlob } from '~/utils/pdf'
import { extractFileExtension, formatDocumentTypeLabel } from '~/utils/student-submission'
import { useFocusTrap } from '~/composables/useFocusTrap'

const props = defineProps({
  open: { type: Boolean, default: false },
  assignmentId: { type: [String, Number], default: null },
  submissionId: { type: [String, Number], default: null },
  filePath: { type: String, default: '' },
  fileName: { type: String, default: '' },
  studentName: { type: String, default: '' },
  title: { type: String, default: '' },
  courseCode: { type: String, default: '' },
  submittedAt: { type: String, default: '' },
  size: { type: String, default: '' },
  pages: { type: [Number, String], default: null },
  note: { type: String, default: '' },
})

const emit = defineEmits(['close'])

const modalRef = ref(null)
const closeBtnRef = ref(null)
const isOpen = computed(() => Boolean(props.open))

useFocusTrap(modalRef, isOpen, {
  initialFocus: closeBtnRef,
  onClose: () => emit('close'),
})

const viewMode = ref('idle') // 'idle' | 'loading' | 'pdf' | 'word' | 'image' | 'download-only' | 'error'
const objectUrl = ref('')
const wordHtml = ref('')
const errorMessage = ref('')
const isLegacyFallback = ref(false)
const resolvedSize = ref('')
const resolvedPages = ref(null)
const downloading = ref(false)
let activeRequestId = 0

const fileExt = computed(() => extractFileExtension(props.fileName))
const formatBadge = computed(() => formatDocumentTypeLabel(props.fileName))
const displaySize = computed(() => resolvedSize.value || props.size || '')
const displayPages = computed(() => {
  const val = resolvedPages.value ?? props.pages
  const num = Number(val)
  return Number.isFinite(num) && num > 0 ? num : null
})

function revokeUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = ''
  }
}

function renderLegacySummaryFallback() {
  const blob = buildSubmissionPdfBlob({
    title: props.title || 'Submission Document',
    studentName: props.studentName || 'Student',
    courseCode: props.courseCode,
    submittedAt: props.submittedAt,
    fileName: props.fileName || 'submission.pdf',
    size: props.size,
    pages: props.pages || 1,
    note: props.note,
  })
  objectUrl.value = URL.createObjectURL(blob)
  isLegacyFallback.value = true
  viewMode.value = 'pdf'
}

async function loadDocument() {
  const requestId = ++activeRequestId
  revokeUrl()
  wordHtml.value = ''
  errorMessage.value = ''
  isLegacyFallback.value = false
  resolvedSize.value = props.size || ''
  resolvedPages.value = props.pages ?? null

  if (!props.open || !props.fileName || !import.meta.client) {
    viewMode.value = 'idle'
    return
  }

  const hasBackendIds =
    props.assignmentId != null &&
    String(props.assignmentId).trim() !== '' &&
    props.submissionId != null &&
    String(props.submissionId).trim() !== '' &&
    !String(props.submissionId).startsWith('missing-')

  if (!hasBackendIds) {
    renderLegacySummaryFallback()
    return
  }

  viewMode.value = 'loading'
  const baseEndpoint = `assignments/${encodeURIComponent(props.assignmentId)}/submissions/${encodeURIComponent(props.submissionId)}`

  try {
    const preview = await apiFetch(`${baseEndpoint}/preview`)
    if (requestId !== activeRequestId) return

    if (preview?.fileSize) resolvedSize.value = preview.fileSize
    if (preview?.pages != null) resolvedPages.value = preview.pages

    if (preview?.kind === 'docx' || preview?.kind === 'doc') {
      wordHtml.value = sanitizePreviewHtml(preview.html || '')
      viewMode.value = 'word'
      return
    }

    if (preview?.kind === 'pdf') {
      const rawBlob = await apiFetch(`${baseEndpoint}/download?inline=1`, {
        responseType: 'blob',
      })
      if (requestId !== activeRequestId) return
      const pdfBlob =
        rawBlob instanceof Blob && rawBlob.type === 'application/pdf'
          ? rawBlob
          : new Blob([rawBlob], { type: 'application/pdf' })
      objectUrl.value = URL.createObjectURL(pdfBlob)
      viewMode.value = 'pdf'
      return
    }

    if (preview?.kind === 'image') {
      const rawBlob = await apiFetch(`${baseEndpoint}/download?inline=1`, {
        responseType: 'blob',
      })
      if (requestId !== activeRequestId) return
      const imgBlob =
        rawBlob instanceof Blob
          ? rawBlob
          : new Blob([rawBlob], { type: preview.mimeType || 'image/png' })
      objectUrl.value = URL.createObjectURL(imgBlob)
      viewMode.value = 'image'
      return
    }

    viewMode.value = 'download-only'
  } catch (err) {
    if (requestId !== activeRequestId) return
    const status = err?.status ?? err?.statusCode ?? err?.response?.status
    if (status === 404 && !props.filePath) {
      renderLegacySummaryFallback()
      return
    }
    const serverMsg =
      err?.data?.message ||
      err?.response?._data?.message ||
      'Unable to load the submitted document file from the server.'
    errorMessage.value = Array.isArray(serverMsg) ? serverMsg.join(' ') : String(serverMsg)
    viewMode.value = 'error'
  }
}

watch(
  () => [props.open, props.assignmentId, props.submissionId, props.filePath, props.fileName],
  ([openState]) => {
    if (!openState) {
      activeRequestId += 1
      revokeUrl()
      viewMode.value = 'idle'
      return
    }
    void loadDocument()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  activeRequestId += 1
  revokeUrl()
})

async function downloadFile() {
  if (downloading.value) return
  const targetName = props.fileName || 'submission'

  const hasBackendIds =
    props.assignmentId != null &&
    String(props.assignmentId).trim() !== '' &&
    props.submissionId != null &&
    String(props.submissionId).trim() !== '' &&
    !String(props.submissionId).startsWith('missing-')

  if (hasBackendIds && !isLegacyFallback.value) {
    downloading.value = true
    try {
      const blob = await apiFetch(
        `assignments/${encodeURIComponent(props.assignmentId)}/submissions/${encodeURIComponent(props.submissionId)}/download`,
        { responseType: 'blob' }
      )
      downloadBlob(
        blob instanceof Blob ? blob : new Blob([blob]),
        targetName,
        blob?.type || 'application/octet-stream'
      )
      return
    } catch {
      // If physical download fails and objectUrl exists, fall through
    } finally {
      downloading.value = false
    }
  }

  if (objectUrl.value) {
    const link = Object.assign(document.createElement('a'), {
      href: objectUrl.value,
      download: isLegacyFallback.value && !targetName.toLowerCase().endsWith('.pdf')
        ? `${targetName}.pdf`
        : targetName,
    })
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="open" class="tl-overlay tl-pdf-overlay" @click.self="emit('close')">
      <div
        ref="modalRef"
        class="tl-modal tl-pdf-modal"
        role="dialog"
        aria-modal="true"
        :aria-label="`Preview ${fileName}`"
      >
        <div class="tl-pdf-head">
          <div class="tl-pdf-title">
            <span class="tl-pdf-ic"><FileText :size="16" /></span>
            <div>
              <div class="tl-pdf-title-row">
                <h3>{{ fileName }}</h3>
                <span v-if="fileExt" class="tl-doc-ext-badge">{{ formatBadge }}</span>
              </div>
              <small>
                {{ studentName }}
                <template v-if="courseCode"> · {{ courseCode }}</template>
                <template v-if="displaySize"> · {{ displaySize }}</template>
                <template v-if="displayPages"> · {{ displayPages }} page{{ displayPages === 1 ? '' : 's' }}</template>
              </small>
            </div>
          </div>
          <div class="tl-pdf-actions">
            <button
              type="button"
              class="tl-btn tl-btn-sm"
              :disabled="downloading || viewMode === 'loading'"
              @click="downloadFile"
            >
              <Download :size="13" />
              {{ downloading ? 'Downloading...' : 'Download' }}
            </button>
            <button
              ref="closeBtnRef"
              type="button"
              class="tl-icon-btn"
              aria-label="Close document viewer"
              @click="emit('close')"
            >
              <X :size="18" />
            </button>
          </div>
        </div>

        <div v-if="isLegacyFallback" class="tl-doc-legacy-banner" role="status">
          <span>No physical file was uploaded for this legacy record — displaying submission metadata summary.</span>
        </div>

        <div class="tl-pdf-body">
          <!-- Loading State -->
          <div v-if="viewMode === 'loading'" class="tl-doc-state">
            <Loader2 :size="26" class="tl-doc-spin" aria-hidden="true" />
            <p>Loading submitted document...</p>
          </div>

          <!-- Real PDF Stream -->
          <iframe
            v-else-if="viewMode === 'pdf' && objectUrl"
            :src="objectUrl"
            :title="fileName"
            class="tl-pdf-frame"
          />

          <!-- Actual Word (.docx / .doc) Paper Preview -->
          <div v-else-if="viewMode === 'word'" class="tl-doc-stage">
            <article class="tl-doc-paper" aria-label="Submitted Word document content">
              <header class="tl-doc-paper-meta">
                <span>{{ fileName }}</span>
                <span>{{ fileExt === 'doc' ? 'Microsoft Word (.doc)' : 'Microsoft Word (.docx)' }}</span>
              </header>
              <!-- eslint-disable-next-line vue/no-v-html -->
              <div class="tl-doc-content" v-html="wordHtml" />
            </article>
          </div>

          <!-- Uploaded Image Preview -->
          <div v-else-if="viewMode === 'image' && objectUrl" class="tl-doc-image-stage">
            <img :src="objectUrl" :alt="fileName" class="tl-doc-image" />
          </div>

          <!-- Archive / Non-Inline Format Card -->
          <div v-else-if="viewMode === 'download-only'" class="tl-doc-state tl-doc-card-state">
            <FileArchive :size="32" aria-hidden="true" />
            <h4>{{ fileName }}</h4>
            <p>
              This <strong>{{ formatBadge }}</strong> submission is stored on the server and ready for download.
            </p>
            <button type="button" class="tl-btn tl-btn-dark" @click="downloadFile">
              <Download :size="14" /> Download original {{ formatBadge }}
            </button>
          </div>

          <!-- Error State -->
          <div v-else-if="viewMode === 'error'" class="tl-doc-state tl-doc-card-state" role="alert">
            <AlertCircle :size="30" aria-hidden="true" />
            <h4>Could not load document</h4>
            <p>{{ errorMessage }}</p>
            <button type="button" class="tl-btn" @click="loadDocument">
              <RefreshCw :size="14" /> Retry
            </button>
          </div>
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
  width: min(960px, 100%);
  height: min(88vh, 860px);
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
  border-bottom: 1px solid var(--tl-border, #e2e8f0);
  background: var(--tl-card, #ffffff);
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

.tl-pdf-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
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

.tl-doc-ext-badge {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--tl-soft, #eef2ff);
  color: var(--tl-ink, #1e293b);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.tl-pdf-title small {
  display: block;
  font-size: 11px;
  color: var(--tl-muted, #64748b);
}

.tl-pdf-ic {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--tl-soft, #f1f5f9);
  color: var(--tl-ink, #0f172a);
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

.tl-doc-legacy-banner {
  padding: 8px 18px;
  font-size: 12px;
  font-weight: 500;
  background: #fef3c7;
  color: #92400e;
  border-bottom: 1px solid #fde68a;
}

.tl-pdf-body {
  flex: 1;
  min-height: 0;
  background: #2b2f3a;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.tl-pdf-frame {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
  flex: 1;
}

/* Word (.docx / .doc) Paper Canvas */
.tl-doc-stage {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 28px 20px 40px;
  background: #2b2f3a;
}

.tl-doc-paper {
  max-width: 780px;
  min-height: 100%;
  margin: 0 auto;
  padding: 44px 54px;
  background: #ffffff;
  color: #111827;
  border-radius: 6px;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.34);
  font-family: "Calibri", "Inter", "Segoe UI", system-ui, sans-serif;
  font-size: 14.5px;
  line-height: 1.65;
  word-wrap: break-word;
}

.tl-doc-paper-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 24px;
  border-bottom: 1px solid #e5e7eb;
  font-size: 11.5px;
  font-weight: 600;
  color: #6b7280;
}

.tl-doc-content :deep(.doc-title) {
  margin: 0 0 12px;
  font-size: 26px;
  font-weight: 750;
  line-height: 1.25;
  color: #0f172a;
}

.tl-doc-content :deep(.doc-subtitle) {
  margin: 0 0 18px;
  font-size: 16px;
  color: #475569;
}

.tl-doc-content :deep(.doc-h1),
.tl-doc-content :deep(h1) {
  margin: 22px 0 10px;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.3;
  color: #0f172a;
}

.tl-doc-content :deep(.doc-h2),
.tl-doc-content :deep(h2) {
  margin: 18px 0 8px;
  font-size: 17.5px;
  font-weight: 700;
  line-height: 1.35;
  color: #1e293b;
}

.tl-doc-content :deep(.doc-h3),
.tl-doc-content :deep(h3),
.tl-doc-content :deep(.doc-h4),
.tl-doc-content :deep(h4) {
  margin: 15px 0 6px;
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.tl-doc-content :deep(.doc-p),
.tl-doc-content :deep(p) {
  margin: 0 0 11px;
  color: #1f2937;
}

.tl-doc-content :deep(.doc-spacer) {
  height: 10px;
}

.tl-doc-content :deep(.doc-align-center) {
  text-align: center;
}

.tl-doc-content :deep(.doc-align-right) {
  text-align: right;
}

.tl-doc-content :deep(.doc-align-justify) {
  text-align: justify;
}

.tl-doc-content :deep(.doc-list) {
  margin: 0 0 14px;
  padding-left: 24px;
  color: #1f2937;
}

.tl-doc-content :deep(.doc-list li) {
  margin-bottom: 5px;
}

.tl-doc-content :deep(.doc-li-depth-1) {
  margin-left: 18px;
}

.tl-doc-content :deep(.doc-li-depth-2),
.tl-doc-content :deep(.doc-li-depth-3) {
  margin-left: 36px;
}

.tl-doc-content :deep(.doc-quote) {
  margin: 12px 0 14px;
  padding: 10px 16px;
  border-left: 3px solid #6366f1;
  background: #f8fafc;
  color: #334155;
  font-style: italic;
}

.tl-doc-content :deep(code) {
  padding: 1px 5px;
  border-radius: 4px;
  background: #f1f5f9;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.9em;
}

.tl-doc-content :deep(a) {
  color: #2563eb;
  text-decoration: underline;
}

.tl-doc-content :deep(.doc-page-break) {
  border: 0;
  border-top: 1.5px dashed #cbd5e1;
  margin: 28px 0;
}

.tl-doc-content :deep(.doc-table-wrap) {
  overflow-x: auto;
  margin: 14px 0 18px;
}

.tl-doc-content :deep(.doc-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.tl-doc-content :deep(.doc-table th),
.tl-doc-content :deep(.doc-table td) {
  border: 1px solid #cbd5e1;
  padding: 8px 10px;
  vertical-align: top;
  text-align: left;
}

.tl-doc-content :deep(.doc-table th) {
  background: #f1f5f9;
  font-weight: 700;
  color: #0f172a;
}

.tl-doc-content :deep(.doc-inline-figure) {
  display: block;
  margin: 12px 0;
  text-align: center;
}

.tl-doc-content :deep(.doc-inline-figure img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}

.tl-doc-content :deep(.doc-empty-notice) {
  padding: 20px;
  border-radius: 8px;
  background: #f8fafc;
  color: #64748b;
  text-align: center;
}

/* Image & Status States */
.tl-doc-image-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: grid;
  place-items: center;
  padding: 24px;
}

.tl-doc-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.35);
}

.tl-doc-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 24px;
  text-align: center;
  color: #e2e8f0;
}

.tl-doc-card-state h4 {
  margin: 4px 0 0;
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}

.tl-doc-card-state p {
  margin: 0 0 6px;
  max-width: 420px;
  font-size: 13.5px;
  line-height: 1.5;
  color: #cbd5e1;
}

.tl-doc-spin {
  animation: tlDocSpin 0.9s linear infinite;
}

@keyframes tlDocSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .tl-pdf-modal {
    height: 92vh;
  }

  .tl-pdf-head {
    padding: 12px 14px;
  }

  .tl-doc-stage {
    padding: 14px 10px 24px;
  }

  .tl-doc-paper {
    padding: 24px 20px;
  }

  .tl-pdf-actions .tl-btn span,
  .tl-pdf-actions .tl-btn {
    padding: 0 10px;
  }
}
</style>
