<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { storeToRefs } from 'pinia'
import { ChevronDown, Search } from 'lucide-vue-next'
import { useInstructorSubmissionsStore } from '@/stores/instructor-submissions'
import { downloadBlob } from '~/utils/download'
import '@/assets/css/instructor-dashboard.css'
import '@/assets/css/instructor-submission.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorSubmissionsStore()
await store.load()
const {
  search, course, assignments, assignment, stats, tab, counts, rows, selected,
  footLine, sortOpen, modal, toast, footer
} = storeToRefs(store)

const tabs = [['needs-review', 'Needs review'], ['graded', 'Graded'], ['missing', 'Yet to submit'], ['all', 'All students']]
const status = {
  'needs-review': ['Needs review', 'tl-pill-amber'],
  graded: ['Graded', 'tl-pill-green'],
  missing: ['Not submitted', 'tl-pill-dark']
}

const rubricRows = computed({ get: () => store.selectedInput.rubricRows, set: (v) => store.setInput({ rubricRows: v }) })
const feedback = computed({ get: () => store.selectedInput.feedback, set: (v) => store.setInput({ feedback: v }) })

const detail = ref(null)
const sortRoot = ref(null)
const pdfOpen = ref(false)
const pdfTarget = ref(null)

function openPdf(item) {
  if (!item?.file) return
  pdfTarget.value = item
  pdfOpen.value = true
}

function closePdf() {
  pdfOpen.value = false
}

async function pick(r) {
  store.select(r.id)
  await nextTick()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  detail.value?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
}
function view(r) { store.select(r.id); store.openModal('review') }

function exportCsv() {
  downloadBlob(
    store.csv,
    `${assignment.value.title.replace(/\s+/g, '-').toLowerCase()}-submissions.csv`,
    'text/csv;charset=utf-8'
  )
  store.flash(`Exported ${counts.value.all} submissions`)
}

useEscapeKey(() => {
  if (pdfOpen.value) {
    closePdf()
    return
  }
  store.closeModal()
  store.sortOpen = false
})

function onClick(e) {
  if (sortRoot.value && !sortRoot.value.contains(e.target)) store.sortOpen = false
}
onMounted(() => document.addEventListener('click', onClick))
onBeforeUnmount(() => document.removeEventListener('click', onClick))
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>Submissions</h1>
        <p>Review student work and keep feedback moving.</p>
      </div>
      <button class="tl-btn" @click="exportCsv">Export submissions</button>
    </section>

    <InstructorCourseBanner :course="course" @manage="store.openModal('course')" />

    <InstructorStatsGrid :stats="stats" />

    <nav class="tl-tabs tl-flat" aria-label="Submission status">
      <button
        v-for="[key, label] in tabs"
        :key="key"
        type="button"
        :class="{ 'tl-on': tab === key }"
        :aria-pressed="tab === key"
        @click="store.setTab(key)"
      >{{ label }} ({{ counts[key] }})</button>
    </nav>

    <section class="tl-card tl-queue">
      <div class="tl-queue-head">
        <div>
          <h2>{{ assignment.title }} · Review queue</h2>
          <p class="tl-sub">{{ rows.length }} {{ rows.length === 1 ? 'submission' : 'submissions' }} · Oldest first · All times in local workspace time</p>
        </div>
        <div class="tl-queue-tools">
          <label class="tl-submission-search">
            <Search :size="14" aria-hidden="true" />
            <input v-model.trim="search" type="search" placeholder="Search students..." aria-label="Search students" />
          </label>
          <div ref="sortRoot" class="tl-sort">
            <button class="tl-btn" :aria-expanded="sortOpen" @click="store.sortOpen = !sortOpen">Assignment <ChevronDown :size="12" /></button>
            <ul v-if="sortOpen" class="tl-menu" role="menu">
              <li v-for="a in assignments" :key="a.id">
                <button role="menuitemradio" :aria-checked="a.id === assignment.id" :class="{ 'tl-on': a.id === assignment.id }" @click="store.setAssignment(a.id)">{{ a.title }}</button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div class="tl-table-wrap">
        <div class="tl-table">
          <div class="tl-q-head"><span>Student / submission</span><span>File type</span><span>Submitted</span><span>Status</span><span>Score</span><span>Action</span></div>
          <div v-for="r in rows" :key="r.id" class="tl-q-row" :class="{ 'tl-selected': r.id === selected?.id }">
            <span class="tl-q-name"><b>{{ r.name }}</b><small>{{ assignment.title }} · {{ course.code }}</small></span>
            <span class="tl-muted">{{ r.status === 'missing' ? '—' : (r.fileType || 'PDF') }}</span>
            <span class="tl-muted">{{ r.atLabel }}</span>
            <span><span class="tl-pill" :class="status[r.status][1]"><span class="tl-dot" /> {{ status[r.status][0] }}</span></span>
            <span class="tl-muted">{{ r.scoreLabel }}</span>
            <span>
              <button v-if="r.status === 'needs-review'" class="tl-btn tl-btn-dark tl-btn-sm" @click="pick(r)">{{ r.draftScore != null ? 'Resume' : 'Review' }}</button>
              <button v-else-if="r.status === 'graded'" class="tl-btn tl-btn-sm" @click="view(r)">View</button>
              <button v-else class="tl-btn tl-btn-sm" :disabled="r.reminded" @click="store.remind(r.id)">{{ r.reminded ? 'Reminded' : 'Remind' }}</button>
            </span>
          </div>
          <p v-if="!rows.length" class="tl-empty">{{ search ? `No students match “${search}”.` : 'Nothing in this view yet.' }}</p>
        </div>
      </div>
      <p class="tl-foot">{{ footLine }}</p>
    </section>

    <InstructorSubmissionsReviewSection
      ref="detail"
      v-model:rubric-rows="rubricRows"
      :selected="selected"
      :assignment="assignment"
      :status-map="status"
      :feedback="feedback"
      @open-review="store.openModal('review')"
      @open-pdf="openPdf"
      @publish="(id, rows, fb) => store.publishGrade(id, rows, fb)"
    />

    <footer class="tl-footer">{{ footer }}</footer>

    <LazyInstructorSubmissionsModals
      v-model:rubric-rows="rubricRows"
      v-model:feedback="feedback"
      :modal="modal"
      :selected="selected"
      :assignment="assignment"
      :course="course"
      :assignment-count="assignments.length"
      :store="store"
      @open-pdf="openPdf"
    />

    <LazyCommonPdfViewerModal
      :open="pdfOpen"
      :assignment-id="pdfTarget?.assignmentId ?? assignment?.id"
      :submission-id="pdfTarget?.submissionId"
      :file-path="pdfTarget?.filePath"
      :file-name="pdfTarget?.file"
      :student-name="pdfTarget?.name"
      :title="assignment.title"
      :course-code="course.code"
      :submitted-at="pdfTarget?.atLabel"
      :size="pdfTarget?.size"
      :pages="pdfTarget?.pages"
      :note="pdfTarget?.note"
      @close="closePdf"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
