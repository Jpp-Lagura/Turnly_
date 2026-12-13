<script setup>
import { storeToRefs } from 'pinia'
import { useInstructorGradebookStore } from '@/stores/instructor-gradebook'
import { downloadBlob } from '~/utils/download'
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

useEscapeKey(() => {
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
      :modal="modal"
      :course="course"
      :assignments="orderedAssignments"
      :saving="saving"
      @close="store.closeModal()"
      @save-grades="store.saveStudentGrades"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
