<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Check, Download, Eye } from 'lucide-vue-next'
import { initialsOf } from '~/utils/db'
import {
  buildSubmissionRubricRows,
  computeWeightedRubricSummary,
  evaluateRubricEntry,
} from '~/utils/rubrics'

const props = defineProps({
  open: { type: Boolean, default: false },
  record: { type: Object, default: null },
  course: { type: Object, required: true },
  assignments: { type: Array, required: true },
  initialAssignmentId: { type: [String, Number], default: null },
  saving: { type: Boolean, default: false },
})

const emit = defineEmits([
  'close',
  'update-grade',
  'view-submission',
  'download-submission',
])

const activeAssignmentId = ref(null)
const draftRows = ref([])
const remarksDraft = ref('')
const feedbackDraft = ref('')
const validationError = ref('')

const activeAssignment = computed(
  () =>
    props.assignments.find((a) => String(a.id) === String(activeAssignmentId.value)) ||
    props.assignments[0] ||
    null
)

const activeEntry = computed(() => {
  if (!props.record || !activeAssignment.value) return null
  return props.record.scores?.[activeAssignment.value.id] ?? null
})

function syncDraftsFromEntry() {
  validationError.value = ''
  const assignment = activeAssignment.value
  const entry = activeEntry.value
  if (!assignment) {
    draftRows.value = []
    remarksDraft.value = ''
    feedbackDraft.value = ''
    return
  }
  const fallbackScore =
    entry?.status === 'graded' ? entry?.score : (entry?.draftScore ?? entry?.score ?? null)
  draftRows.value = buildSubmissionRubricRows(
    assignment.rubric || [],
    entry?.rubricRows || [],
    fallbackScore
  ).map((r) => ({ ...r }))
  remarksDraft.value = entry?.remarks ?? ''
  feedbackDraft.value = entry?.feedback ?? ''
}

watch(
  () => [props.open, props.record?.id, props.initialAssignmentId],
  ([isOpen]) => {
    if (!isOpen || !props.record) return
    const fallbackId =
      props.initialAssignmentId ??
      props.assignments.find((a) => props.record?.scores?.[a.id]?.status === 'graded')?.id ??
      props.assignments[0]?.id ??
      null
    activeAssignmentId.value = fallbackId
    syncDraftsFromEntry()
  },
  { immediate: true }
)

watch(activeAssignmentId, () => {
  if (props.open) syncDraftsFromEntry()
})

const studentInitials = computed(() => initialsOf(props.record?.name || 'Student'))

const statusBadge = computed(() => {
  const entry = activeEntry.value
  if (!entry || entry.status === 'missing') {
    return { label: 'Not submitted', tone: 'is-muted' }
  }
  if (entry.status === 'graded') {
    return { label: 'Graded', tone: 'is-graded' }
  }
  if (entry.draftScore != null) {
    return { label: 'Draft', tone: 'is-draft' }
  }
  return { label: 'Submitted', tone: 'is-submitted' }
})

const hasSubmissionDocument = computed(() => {
  const entry = activeEntry.value
  return Boolean(entry && (entry.submissionId != null || entry.fileName || entry.status !== 'missing'))
})

const submissionMetaText = computed(() => {
  const entry = activeEntry.value
  const assignment = activeAssignment.value
  if (!entry || (entry.status === 'missing' && !entry.fileName && !entry.submittedAt)) {
    return 'No submission file uploaded yet'
  }
  const fallbackFile = `${String(props.record?.name || 'Student').trim().replace(/\s+/g, '-')}-${String(assignment?.title || 'Submission').trim().replace(/\s+/g, '')}.pdf`
  const fileName = entry.fileName || fallbackFile
  if (!entry.submittedAt) return fileName
  const parsed = new Date(entry.submittedAt)
  if (Number.isNaN(parsed.getTime())) return fileName
  const formattedDate = parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  return `${fileName} · Submitted ${formattedDate}`
})

const summary = computed(() =>
  computeWeightedRubricSummary(draftRows.value, {
    courseWeightPercentage: activeAssignment.value?.courseWeightPercentage ?? 20,
    performanceLevels: activeAssignment.value?.performanceLevels ?? [],
  })
)

function formatEnteredPct(val) {
  const num = Number(val) || 0
  return Number.isInteger(num) ? String(num) : num.toFixed(1)
}

function onScoreInput(index, rawValue) {
  validationError.value = ''
  const next = draftRows.value.map((r, idx) => {
    if (idx !== index) return r
    if (rawValue === '' || rawValue == null) {
      return { ...r, score: '' }
    }
    const parsed = Number(rawValue)
    return { ...r, score: Number.isFinite(parsed) ? parsed : rawValue }
  })
  draftRows.value = next
}

function handleUpdateGrade() {
  if (!props.record || !activeAssignment.value || props.saving) return
  const check = evaluateRubricEntry(draftRows.value)
  if (!check.valid) {
    validationError.value = check.error
    return
  }
  validationError.value = ''
  emit('update-grade', {
    recordId: props.record.id,
    assignmentId: activeAssignment.value.id,
    rubricRows: draftRows.value.map((r) => ({ ...r, score: Number(r.score) })),
    remarks: remarksDraft.value,
    feedback: feedbackDraft.value,
  })
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="open && record" class="tl-overlay vg-overlay" @click.self="emit('close')">
      <div
        class="vg-modal"
        role="dialog"
        aria-modal="true"
        :aria-label="`Grade details for ${record.name}`"
      >
        <!-- Top Header -->
        <header class="vg-header">
          <div class="vg-header-left">
            <button
              type="button"
              class="vg-back-btn"
              aria-label="Back to gradebook"
              @click="emit('close')"
            >
              <ArrowLeft :size="16" />
            </button>

            <span class="vg-avatar" aria-hidden="true">{{ studentInitials }}</span>

            <div class="vg-identity">
              <div class="vg-kicker-row">
                <span class="vg-kicker">
                  <span class="vg-kicker-dot" aria-hidden="true" />
                  {{ activeAssignment?.title || 'Assignment' }}
                </span>

                <div v-if="assignments.length > 1" class="vg-assign-tabs" role="tablist" aria-label="Select assignment">
                  <button
                    v-for="a in assignments"
                    :key="a.id"
                    type="button"
                    role="tab"
                    class="vg-assign-tab"
                    :class="{ 'is-active': String(a.id) === String(activeAssignment?.id) }"
                    :aria-selected="String(a.id) === String(activeAssignment?.id)"
                    @click="activeAssignmentId = a.id"
                  >
                    {{ a.title }}
                  </button>
                </div>
              </div>

              <h2 class="vg-student-name">{{ record.name }}</h2>
              <p class="vg-sub-meta">{{ submissionMetaText }}</p>
            </div>
          </div>

          <div class="vg-header-right">
            <button
              type="button"
              class="vg-outline-btn"
              :disabled="!hasSubmissionDocument"
              @click="emit('view-submission', { record, assignment: activeAssignment, entry: activeEntry })"
            >
              <Eye :size="15" aria-hidden="true" />
              View submission
            </button>

            <button
              type="button"
              class="vg-outline-btn"
              :disabled="!hasSubmissionDocument"
              @click="emit('download-submission', { record, assignment: activeAssignment, entry: activeEntry })"
            >
              <Download :size="15" aria-hidden="true" />
              Download submission
            </button>

            <span class="vg-status-pill" :class="statusBadge.tone">
              {{ statusBadge.label }}
            </span>
          </div>
        </header>

        <!-- Scrollable Body -->
        <div class="vg-body">
          <p v-if="validationError" class="vg-alert" role="alert">{{ validationError }}</p>

          <!-- 4-Column Criterion Table -->
          <div class="vg-table-wrap">
            <div class="vg-thead">
              <span>CRITERION</span>
              <span class="vg-col-weight">CO WEIGHT</span>
              <span>PERFORMANCE LEVEL</span>
              <span class="vg-col-points">POINTS EARNED</span>
            </div>

            <div
              v-for="(row, idx) in summary.criteria"
              :key="row.criterionId || idx"
              class="vg-trow"
            >
              <div class="vg-crit-cell">
                <span class="vg-crit-kicker">{{ row.categoryLabel }} · {{ row.coLabel }}</span>
                <strong class="vg-crit-title">{{ row.criterion }}</strong>
                <p v-if="row.description" class="vg-crit-desc">{{ row.description }}</p>
              </div>

              <div class="vg-weight-cell">
                <strong>{{ row.normalizedWeightPct.toFixed(1) }}%</strong>
                <small>{{ formatEnteredPct(row.enteredWeight) }}% entered</small>
              </div>

              <div class="vg-perf-cell">
                <strong :class="row.performance ? `tone-${row.performance.tone}` : 'tone-muted'">
                  {{ row.performance ? row.performance.levelName : 'Not scored' }}
                </strong>
                <small>
                  {{
                    row.performance
                      ? `${row.performance.rangeLabel} · ${row.performance.description}`
                      : 'Enter points earned to compute performance level.'
                  }}
                </small>
              </div>

              <div class="vg-points-cell">
                <label class="vg-points-box">
                  <input
                    type="number"
                    min="0"
                    :max="row.maxScore"
                    step="any"
                    :value="draftRows[idx]?.score"
                    :aria-label="`Points earned for ${row.criterion}`"
                    placeholder="0"
                    @input="onScoreInput(idx, $event.target.value)"
                  />
                  <span>/ {{ row.maxScore }}</span>
                </label>
              </div>
            </div>
          </div>

          <!-- Soft Emerald Summary Banner -->
          <section class="vg-summary-banner" aria-label="Weighted grade summary">
            <div class="vg-summary-grid">
              <div class="vg-summary-metric">
                <span class="vg-summary-label">Student points</span>
                <strong class="vg-summary-value">
                  {{ summary.studentPointsEarned.toFixed(2) }} / {{ summary.studentPointsMax.toFixed(2) }}
                </strong>
              </div>

              <div class="vg-summary-metric">
                <span class="vg-summary-label">Course outcomes</span>
                <strong class="vg-summary-value">
                  {{ summary.outcomeCount }}
                  <small>equal weight</small>
                </strong>
              </div>

              <div class="vg-summary-metric">
                <span class="vg-summary-label">Weighted assignment grade</span>
                <strong class="vg-summary-value">
                  {{ summary.weightedAssignmentGradePct.toFixed(1) }}%
                </strong>
              </div>

              <div class="vg-summary-metric">
                <span class="vg-summary-label">Course-weight contribution</span>
                <strong class="vg-summary-value">
                  {{ summary.courseWeightEarned.toFixed(2) }} / {{ summary.courseWeightMax.toFixed(2) }}
                  <small>percentage points</small>
                </strong>
              </div>
            </div>

            <p class="vg-summary-caption">
              Each CO is scored independently. Criterion weights normalize to 100% within each CO, then CO percentages are averaged equally for the assignment grade.
            </p>
          </section>

          <!-- Per-CO Breakdown Cards -->
          <section v-if="summary.coSummaries.length" class="vg-co-grid" aria-label="Course outcome scores">
            <article
              v-for="co in summary.coSummaries"
              :key="co.key"
              class="vg-co-card"
            >
              <div class="vg-co-head">
                <strong>{{ co.label }}</strong>
                <span>{{ co.enteredWeightSum.toFixed(1) }}% entered → 100% normalized</span>
              </div>
              <div class="vg-co-metrics">
                <div>
                  <small>Points</small>
                  <strong>{{ co.earnedPoints.toFixed(2) }} / {{ co.maxPoints.toFixed(2) }}</strong>
                </div>
                <div class="vg-co-right">
                  <small>Weighted CO score</small>
                  <strong class="vg-co-pct">{{ co.weightedCoScorePct.toFixed(1) }}%</strong>
                </div>
              </div>
            </article>
          </section>

          <!-- Remarks & Feedback -->
          <section class="vg-notes-grid">
            <div class="vg-note-field">
              <label for="vg-remarks-input">
                <strong>Remarks</strong>
                <span>Optional</span>
              </label>
              <input
                id="vg-remarks-input"
                v-model="remarksDraft"
                type="text"
                class="vg-text-input"
                placeholder="Summarize key strengths or areas needing attention..."
              />
            </div>

            <div class="vg-note-field">
              <label for="vg-feedback-input">
                <strong>Feedback</strong>
                <span>Optional</span>
              </label>
              <textarea
                id="vg-feedback-input"
                v-model="feedbackDraft"
                rows="3"
                class="vg-textarea"
                placeholder="Write detailed feedback visible to the student..."
              />
            </div>
          </section>
        </div>

        <!-- Footer -->
        <footer class="vg-footer">
          <span class="vg-footer-note">CO weights normalize to 100%; CO scores are averaged equally.</span>

          <button
            type="button"
            class="vg-update-btn"
            :disabled="saving"
            @click="handleUpdateGrade"
          >
            <Check :size="15" aria-hidden="true" />
            {{ saving ? 'Updating...' : 'Update grade' }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>
