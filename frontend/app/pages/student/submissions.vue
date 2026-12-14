<script setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useSubmissionsStore } from '~/stores/students-submissions'

definePageMeta({ middleware: 'auth', role: 'student' })

const store = useSubmissionsStore()
const submissionFlow = useStudentSubmissionFlow()
await store.load(true)
const { query, course, status, dateRangeId } = storeToRefs(store)

const cards = computed(() => {
  const s = store.stats
  return [
    { label: 'Total Submitted', value: s.total, note: `Across ${s.courseCount} courses` },
    { label: 'On Time', value: s.onTime, note: `${s.onTimePct}% of submissions` },
    { label: 'Late', value: s.late, note: s.lateNames || 'None' },
    {
      label: 'Awaiting Grade',
      value: s.awaiting,
      note: s.awaitingLate ? `Includes ${s.awaitingLate} late upload` : 'All on time'
    }
  ]
})

const banner = computed(() => store.needsRevision[0])
</script>

<template>
  <div class="content">
    <!-- Header -->
    <header class="page-head">
      <div>
        <h1>My Submissions</h1>
        <p class="sub">A clear record of your work, from upload to instructor feedback.</p>
      </div>
      <div class="date-range">
        <label for="range">Date range</label>
        <div class="select">
          <select id="range" v-model="dateRangeId">
            <option v-for="r in store.dateRanges" :key="r.id" :value="r.id">{{ r.label }}</option>
          </select>
          <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </header>

    <!-- Stat cards -->
    <section class="stats">
      <div v-for="c in cards" :key="c.label" class="stat">
        <div class="top">
          <span>{{ c.label }}</span>
          <div class="ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11v5c3 2.5 9 2.5 12 0v-5" /></svg>
          </div>
        </div>
        <div class="num">{{ c.value }}</div>
        <div class="note">{{ c.note }}</div>
      </div>
    </section>

    <!-- Banner -->
    <div v-if="banner" class="banner">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M12 9v4M12 16h.01" /></svg>
      <div class="txt">
        <b>
          {{ store.needsRevision.length === 1
            ? 'One submission needs a second look'
            : `${store.needsRevision.length} submissions need a second look` }}
        </b>
        <span>{{ banner.assignment }} · {{ banner.course }}. Review your instructor's notes before resubmitting.</span>
      </div>
      <div class="banner-actions">
        <button type="button" class="btn" @click="store.openFeedback(banner)">View feedback</button>
        <button type="button" class="btn btn-primary-dark" @click="submissionFlow.openSubmission(banner)">
          Resubmit
        </button>
      </div>
    </div>

    <!-- Filters -->
    <section class="filters">
      <div>
        <label for="q">Search submissions</label>
        <div class="field">
          <input id="q" v-model="query" placeholder="Search assignments or files..." />
        </div>
      </div>
      <div>
        <label for="course">Course</label>
        <div class="select">
          <select id="course" v-model="course">
            <option value="">All courses</option>
            <option v-for="c in store.courses" :key="c" :value="c">{{ c }}</option>
          </select>
          <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
      <div>
        <label for="status">Status</label>
        <div class="select">
          <select id="status" v-model="status">
            <option value="">All statuses</option>
            <option v-for="s in store.statuses" :key="s" :value="s">{{ s }}</option>
          </select>
          <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </section>

    <!-- Table -->
    <section class="panel">
      <div class="panel-head">
        <h2>Submission history</h2>
        <button type="button" class="sort" @click="store.toggleSort">
          {{ store.newestFirst ? 'Newest first' : 'Oldest first' }}
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="width:22%">Assignment</th>
              <th>Course</th>
              <th>Submitted On</th>
              <th>File name</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in store.paged" :key="s.id">
              <td class="asg">
                <b>{{ s.assignment }}</b>
                <button v-if="s.grade" type="button" class="grade-link" @click="store.openFeedback(s)">
                  {{ s.grade }} · Feedback available
                </button>
              </td>
              <td class="course">{{ s.course }}</td>
              <td class="when">
                <b>{{ store.fmtDate(s.submittedAt) }}</b>
                <small>{{ store.fmtTime(s.submittedAt) }}</small>
              </td>
              <td>
                <div class="file">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>
                  {{ s.file }}
                </div>
              </td>
              <td><span class="pill" :class="store.toneOf(s.status)">{{ s.status }}</span></td>
              <td>
                <div class="actions">
                  <button
                    v-if="s.rawStatus === 'needs-revision'"
                    type="button"
                    class="btn sm btn-primary-dark"
                    @click="submissionFlow.openSubmission(s)"
                  >
                    Resubmit
                  </button>
                  <button type="button" class="btn sm" @click="store.download(s)">Download</button>
                  <button type="button" class="btn sm" @click="store.openDetails(s)">View</button>
                </div>
              </td>
            </tr>

            <tr v-if="!store.filtered.length">
              <td colspan="6" class="empty">
                No submissions match your filters.
                <button type="button" class="link" @click="store.resetFilters">Clear filters</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="table-foot">
        <span>Showing {{ store.showingFrom }}–{{ store.showingTo }} of {{ store.filtered.length }} submissions</span>
        <div class="pager">
          <button type="button" class="btn sm" :disabled="store.page === 1" @click="store.prevPage">Previous</button>
          <button type="button" class="btn sm cur">{{ store.page }}</button>
          <button type="button" class="btn sm" :disabled="store.page === store.totalPages" @click="store.nextPage">Next</button>
        </div>
      </div>
    </section>

    <p class="foot-note">
      {{ store.summary.graded }} graded · {{ store.summary.awaiting }} awaiting grade ·
      {{ store.summary.revision }} needs revision. Your original files and submission
      timestamps are always saved.
    </p>
    <p class="foot-brand">Turnly · Fall 2026 · All times shown in local workspace time</p>

    <StudentSubmissionsModals />
    <StudentSubmissionFlowHost :flow="submissionFlow" />
    <LazyCommonPdfViewerModal
      :open="Boolean(store.previewTarget)"
      :assignment-id="store.previewTarget?.assignmentId"
      :submission-id="store.previewTarget?.id"
      :file-path="store.previewTarget?.filePath"
      :file-name="store.previewTarget?.file"
      :student-name="store.previewTarget ? 'My Submission' : ''"
      :title="store.previewTarget?.assignment"
      :course-code="store.previewTarget?.course"
      :submitted-at="store.previewTarget?.submittedAt ? store.fmtDate(store.previewTarget.submittedAt) : ''"
      :size="store.previewTarget?.size"
      :pages="store.previewTarget?.pages"
      :note="store.previewTarget?.comment"
      @close="store.closePreview()"
    />
  </div>
</template>

<style src="~/assets/css/student-submission.css" scoped></style>
<style scoped>
.banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.btn-primary-dark {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-primary-contrast);
  font-weight: 650;
}

.btn-primary-dark:hover:not(:disabled) {
  background: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

@media (max-width: 700px) {
  .banner-actions {
    width: 100%;
    flex-wrap: wrap;
  }
  .banner-actions .btn {
    flex: 1 1 auto;
  }
}
</style>
