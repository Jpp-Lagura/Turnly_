<script setup>
import { reactive } from 'vue'
import { storeToRefs } from 'pinia'
import { useInstructorGradebookStore } from '@/stores/instructor-gradebook'
import { apiFetch } from '~/utils/api'
import { downloadBlob } from '~/utils/download'
import { buildSubmissionPdfBlob } from '~/utils/pdf'
import '@/assets/css/instructor-dashboard.css'
import '@/assets/css/instructor-gradebook.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorGradebookStore()
await store.load()

const {
  course,
  orderedAssignments,
  displayedAssignments,
  totalPoints,
  filteredRows,
  records,
  draftEntries,
  stats,
  selectedId,
  search,
  statusFilter,
  assignmentFilter,
  statusMenuOpen,
  assignmentMenuOpen,
  modal,
  saving,
  footer,
  toast
} = storeToRefs(store)

function exportGradebook() {
  const slug = (course.value.code || 'course').replace(/\s+/g, '-').toLowerCase()
  downloadBlob(store.csv, `${slug}-gradebook.csv`, 'text/csv;charset=utf-8')
  store.flash(`Exported ${records.value.length} student grades`)
}

const pdfPreview = reactive({
  open: false,
  assignmentId: null,
  submissionId: null,
  filePath: '',
  fileName: '',
  studentName: '',
  title: '',
  courseCode: '',
  submittedAt: '',
  size: '',
  pages: null,
  note: '',
})

function buildFallbackFileName(record, assignment, entry) {
  if (entry?.fileName) return entry.fileName
  const studentSlug = String(record?.name || 'Student').trim().replace(/\s+/g, '-')
  const assignSlug = String(assignment?.title || 'Submission').trim().replace(/\s+/g, '')
  return `${studentSlug}-${assignSlug}.pdf`
}

function openSubmissionPreview({ record, assignment, entry }) {
  if (!record || !assignment) return
  pdfPreview.assignmentId = assignment.id ?? null
  pdfPreview.submissionId = entry?.submissionId ?? null
  pdfPreview.filePath = entry?.filePath || ''
  pdfPreview.fileName = buildFallbackFileName(record, assignment, entry)
  pdfPreview.studentName = record.name || 'Student'
  pdfPreview.title = assignment.title || 'Submission'
  pdfPreview.courseCode = course.value?.code || ''
  pdfPreview.submittedAt = entry?.submittedAt
    ? new Date(entry.submittedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''
  pdfPreview.size = entry?.fileSize || ''
  pdfPreview.pages = entry?.pages ?? null
  pdfPreview.note = entry?.note || ''
  pdfPreview.open = true
}

async function downloadSubmission({ record, assignment, entry }) {
  if (!record || !assignment) return
  const fileName = buildFallbackFileName(record, assignment, entry)

  if (entry?.submissionId != null) {
    try {
      const blob = await apiFetch(
        `assignments/${encodeURIComponent(assignment.id)}/submissions/${encodeURIComponent(entry.submissionId)}/download`,
        { responseType: 'blob' }
      )
      downloadBlob(blob, fileName, blob?.type || 'application/octet-stream')
      store.flash(`Downloading ${fileName}`)
      return
    } catch {
      if (entry?.filePath) {
        store.flash('Unable to download the submitted file.')
        return
      }
    }
  }

  const pdfBlob = buildSubmissionPdfBlob({
    title: assignment.title || 'Submission Document',
    studentName: record.name || 'Student',
    courseCode: course.value?.code || '',
    submittedAt: entry?.submittedAt || '',
    fileName,
    size: entry?.fileSize || '1.0 MB',
    pages: entry?.pages || 1,
    note: entry?.note || '',
  })
  downloadBlob(pdfBlob, fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`, 'application/pdf')
  store.flash(`Downloaded ${fileName}`)
}

useEscapeKey(() => {
  if (pdfPreview.open) {
    pdfPreview.open = false
    return
  }
  store.closeModal()
  store.statusMenuOpen = false
  store.assignmentMenuOpen = false
})
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>Gradebook</h1>
        <p>Manage student scores and publish final assignment grades.</p>
      </div>
      <button type="button" class="tl-btn" @click="exportGradebook">Export gradebook</button>
    </section>

    <InstructorCourseBanner :course="course" @manage="store.openModal('course')" />

    <InstructorStatsGrid :stats="stats" />

    <section v-if="draftEntries.length" class="tl-card tl-draft-banner">
      <div>
        <b>
          {{ draftEntries.length }} draft score{{ draftEntries.length === 1 ? '' : 's' }} ready to publish
        </b>
        <p>
          {{ draftEntries[0].record.name }} has an unpublished draft score for {{ draftEntries[0].assignment.title }}.
        </p>
      </div>
      <button
        type="button"
        class="tl-btn tl-btn-dark"
        :disabled="saving"
        @click="store.publishAllDrafts()"
      >
        {{ saving ? 'Publishing...' : 'Publish drafts' }}
      </button>
    </section>

    <InstructorGradebookTableCard
      v-model:search="search"
      :course="course"
      :assignments="orderedAssignments"
      :displayed-assignments="displayedAssignments"
      :total-points="totalPoints"
      :rows="filteredRows"
      :total-students="records.length"
      :selected-id="selectedId"
      :status-filter="statusFilter"
      :assignment-filter="assignmentFilter"
      :status-menu-open="statusMenuOpen"
      :assignment-menu-open="assignmentMenuOpen"
      @select-row="store.selectRow"
      @view-grade="(r) => store.openModal('view-grade', r)"
      @edit-row="(r) => store.openModal('edit', r)"
      @set-status-filter="store.setStatusFilter"
      @set-assignment-filter="store.setAssignmentFilter"
      @toggle-status-menu="store.statusMenuOpen = !store.statusMenuOpen; store.assignmentMenuOpen = false"
      @toggle-assignment-menu="store.assignmentMenuOpen = !store.assignmentMenuOpen; store.statusMenuOpen = false"
      @close-menus="store.statusMenuOpen = false; store.assignmentMenuOpen = false"
    />

    <section class="tl-card tl-guide">
      <h3>How to read the gradebook</h3>
      <div class="tl-guide-grid">
        <div class="tl-guide-item">
          <b class="tl-guide-green">Published</b>
          <p>Scores visible to students across all graded course assignments.</p>
        </div>
        <div class="tl-guide-item">
          <b class="tl-guide-amber">Draft / In progress</b>
          <p>Saved draft scores or submitted work still waiting to be published.</p>
        </div>
        <div class="tl-guide-item">
          <b>Not submitted</b>
          <p>Student has not uploaded a submission for one or more assignments yet.</p>
        </div>
      </div>
    </section>

    <footer class="tl-footer">{{ footer }}</footer>

    <InstructorGradebookModals
      :modal="modal?.type !== 'view-grade' ? modal : null"
      :course="course"
      :assignments="orderedAssignments"
      :saving="saving"
      @close="store.closeModal()"
      @save-grades="store.saveStudentGrades"
    />

    <InstructorGradebookViewGradeModal
      :open="modal?.type === 'view-grade'"
      :record="modal?.type === 'view-grade' ? modal.record : null"
      :course="course"
      :assignments="orderedAssignments"
      :initial-assignment-id="modal?.assignmentId ?? null"
      :saving="saving"
      @close="store.closeModal()"
      @update-grade="store.updateAssignmentGrade"
      @view-submission="openSubmissionPreview"
      @download-submission="downloadSubmission"
    />

    <LazyCommonPdfViewerModal
      :open="pdfPreview.open"
      :assignment-id="pdfPreview.assignmentId"
      :submission-id="pdfPreview.submissionId"
      :file-path="pdfPreview.filePath"
      :file-name="pdfPreview.fileName"
      :student-name="pdfPreview.studentName"
      :title="pdfPreview.title"
      :course-code="pdfPreview.courseCode"
      :submitted-at="pdfPreview.submittedAt"
      :size="pdfPreview.size"
      :pages="pdfPreview.pages"
      :note="pdfPreview.note"
      @close="pdfPreview.open = false"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
