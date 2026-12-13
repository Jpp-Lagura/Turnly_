<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { Plus, Trash2, X } from 'lucide-vue-next'
import {
  DEFAULT_COURSE_OUTCOMES,
  MIN_COURSE_OUTCOMES,
  buildStarterRubric,
  buildSubmissionRubricRows,
  outcomeShortTag,
  sumRubricMax,
  validateRubric,
} from '~/utils/rubrics'

const props = defineProps({
  modal: { type: Object, default: null },
  modalAssignment: { type: Object, default: null },
  modalSubs: { type: Array, required: true },
  course: { type: Object, required: true },
  counts: { type: Object, required: true },
  store: { type: Object, required: true }
})

const subStatus = { 'needs-review': ['Needs review', 'tl-pill-amber'], graded: ['Graded', 'tl-pill-green'] }
const form = reactive({ title: '', dueAt: '', description: '', rubric: [] })
const subRubrics = reactive({})
const subFeedback = reactive({})
const expandedSubId = ref(null)
const error = ref('')

const rubricCheck = computed(() => validateRubric(form.rubric))
const totalRubricPoints = computed(() => sumRubricMax(form.rubric))

function initSubmissionsState() {
  const assign = props.modalAssignment
  if (!assign) return
  for (const s of props.modalSubs) {
    subRubrics[s.id] = buildSubmissionRubricRows(
      assign.rubric || [],
      s.rubricRows || [],
      s.status === 'graded' ? s.score : s.draftScore
    )
    subFeedback[s.id] = s.feedback || ''
  }
  const firstPending = props.modalSubs.find((s) => s.status === 'needs-review') ?? props.modalSubs[0]
  expandedSubId.value = firstPending?.id ?? null
}

watch(
  () => props.modal,
  (m) => {
    error.value = ''
    if (m?.type === 'create') {
      Object.assign(form, {
        title: '',
        dueAt: '2026-12-20T23:59',
        description: '',
        rubric: buildStarterRubric(100),
      })
    }
    if (m?.type === 'edit' && props.modalAssignment) {
      const a = props.modalAssignment
      Object.assign(form, {
        title: a.title,
        dueAt: a.dueAt,
        description: a.description,
        rubric: (a.rubric?.length ? a.rubric : buildStarterRubric(a.points)).map((r, idx) => ({
          id: r.id || `crit-${a.id}-${idx + 1}`,
          courseOutcome: r.courseOutcome || `CO${idx + 1}`,
          criterion: r.criterion || '',
          description: r.description || '',
          maxScore: Number(r.maxScore) || 10,
        })),
      })
    }
    if (m?.type === 'submissions') {
      initSubmissionsState()
    }
  }
)

function addCriterion() {
  const nextIndex = form.rubric.length + 1
  const preset = DEFAULT_COURSE_OUTCOMES[nextIndex - 1] || `CO${nextIndex}: Course Outcome ${nextIndex}`
  form.rubric.push({
    id: `crit-${Date.now()}-${nextIndex}`,
    courseOutcome: preset,
    criterion: '',
    description: '',
    maxScore: 20,
  })
}

function removeCriterion(idx) {
  if (form.rubric.length <= 1) return
  form.rubric.splice(idx, 1)
}

function save(publish) {
  error.value = ''
  const payload = {
    title: form.title,
    dueAt: form.dueAt,
    description: form.description,
    points: totalRubricPoints.value,
    rubric: form.rubric,
  }
  const res = props.modal.type === 'create'
    ? props.store.createAssignment(payload, publish)
    : props.store.updateAssignment(props.modal.id, payload)
  if (!res?.ok) error.value = res?.error || 'Could not save assignment.'
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="tl-overlay" @click.self="store.closeModal()">
    <!-- create / edit -->
    <form v-if="modal.type === 'create' || (modal.type === 'edit' && modalAssignment)" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true" @submit.prevent="save(false)">
      <div class="tl-modal-head">
        <h3>{{ modal.type === 'create' ? 'Create assignment & rubric' : 'Edit assignment & rubric' }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>

      <label class="tl-field-label" for="f-title">Title</label>
      <input id="f-title" v-model="form.title" class="tl-input" placeholder="Midterm project" />

      <div class="tl-two">
        <div>
          <label class="tl-field-label" for="f-due">Due date</label>
          <input id="f-due" v-model="form.dueAt" class="tl-input" type="datetime-local" />
        </div>
        <div>
          <label class="tl-field-label" for="f-pts">Total points</label>
          <input id="f-pts" :value="totalRubricPoints" class="tl-input" type="number" readonly aria-label="Total points calculated from rubric" />
        </div>
      </div>

      <label class="tl-field-label" for="f-desc">Description</label>
      <textarea id="f-desc" v-model="form.description" class="tl-textarea" placeholder="What should students submit?" />

      <section class="tl-rubric-box" aria-label="Grading rubric and course outcomes">
        <div class="tl-rubric-box-head">
          <div>
            <b>Grading rubric &amp; Course Outcomes</b>
            <small class="tl-muted" style="display: block; margin-top: 2px;">
              Require at least {{ MIN_COURSE_OUTCOMES }} distinct course outcomes. Total points sum automatically.
            </small>
          </div>
          <div class="tl-rubric-meta">
            <span class="tl-pill" :class="rubricCheck.outcomeCount >= MIN_COURSE_OUTCOMES ? 'tl-pill-green' : 'tl-pill-amber'">
              <span class="tl-dot" /> {{ rubricCheck.outcomeCount }} / {{ MIN_COURSE_OUTCOMES }} min COs
            </span>
            <span class="tl-pill tl-pill-dark">{{ totalRubricPoints }} pts</span>
          </div>
        </div>

        <datalist id="tl-co-presets">
          <option v-for="co in DEFAULT_COURSE_OUTCOMES" :key="co" :value="co" />
        </datalist>

        <TransitionGroup name="turnly-fade" tag="div" class="tl-rubric-rows">
          <div v-for="(row, idx) in form.rubric" :key="row.id" class="tl-rubric-row">
            <div class="tl-rubric-row-top">
              <input
                v-model="row.courseOutcome"
                list="tl-co-presets"
                class="tl-input"
                placeholder="Course outcome (e.g. CO1)"
                :aria-label="`Criterion ${idx + 1} course outcome`"
              />
              <input
                v-model="row.criterion"
                class="tl-input"
                placeholder="Criterion name"
                :aria-label="`Criterion ${idx + 1} name`"
              />
              <input
                v-model.number="row.maxScore"
                class="tl-input"
                type="number"
                min="1"
                placeholder="Pts"
                :aria-label="`Criterion ${idx + 1} max points`"
              />
              <button
                type="button"
                class="tl-rubric-remove"
                title="Remove criterion"
                aria-label="Remove criterion"
                :disabled="form.rubric.length <= 1"
                @click="removeCriterion(idx)"
              >
                <Trash2 :size="14" />
              </button>
            </div>
            <input
              v-model="row.description"
              class="tl-input tl-rubric-desc"
              placeholder="Optional performance expectation / grading guidance"
              :aria-label="`Criterion ${idx + 1} description`"
            />
          </div>
        </TransitionGroup>

        <div class="tl-rubric-foot">
          <button type="button" class="tl-btn tl-btn-sm" @click="addCriterion">
            <Plus :size="13" /> Add criterion
          </button>
          <span class="tl-muted">{{ form.rubric.length }} criteria configured</span>
        </div>
      </section>

      <p v-if="error" class="tl-error" role="alert">{{ error }}</p>

      <div class="tl-modal-foot tl-between">
        <button v-if="modal.type === 'edit'" type="button" class="tl-link" @click="store.togglePublish(modal.id)">{{ modalAssignment.published ? 'Move to drafts' : 'Publish' }}</button>
        <span v-else />
        <div class="tl-modal-actions">
          <button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button>
          <template v-if="modal.type === 'create'">
            <button type="submit" class="tl-btn">Save as draft</button>
            <button type="button" class="tl-btn tl-btn-dark" @click="save(true)">Publish</button>
          </template>
          <button v-else type="submit" class="tl-btn tl-btn-dark">Save changes</button>
        </div>
      </div>
    </form>

    <!-- submissions -->
    <div v-else-if="modal.type === 'submissions' && modalAssignment" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ modalAssignment.title }} · Rubric grading</h3>
        <button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <p class="tl-line" style="margin-top: 0;">{{ modalAssignment.submitted }} / {{ modalAssignment.total }} submitted · {{ modalAssignment.needReview }} need review</p>

      <div v-if="modalAssignment.rubric?.length" class="tl-rubric-chips">
        <span v-for="c in modalAssignment.rubric" :key="c.id" class="tl-rubric-chip">
          <span class="tl-co-tag">{{ outcomeShortTag(c.courseOutcome) }}</span>
          <span>{{ c.criterion }} ({{ c.maxScore }})</span>
        </span>
      </div>

      <ul v-if="modalSubs.length" class="tl-list">
        <li v-for="s in modalSubs" :key="s.id" style="display: block;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span class="tl-who">
              <b>{{ s.name }}</b>
              <span class="tl-pill" :class="subStatus[s.status][1]"><span class="tl-dot" /> {{ subStatus[s.status][0] }}</span>
            </span>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="tl-muted">
                {{ s.status === 'graded' ? `${s.score} / ${modalAssignment.points}` : s.draftScore != null ? `${s.draftScore} draft` : 'Ungraded' }}
              </span>
              <button
                type="button"
                class="tl-btn tl-btn-sm"
                @click="expandedSubId = expandedSubId === s.id ? null : s.id"
              >
                {{ expandedSubId === s.id ? 'Hide rubric' : s.status === 'graded' ? 'Edit rubric' : 'Grade with rubric' }}
              </button>
            </div>
          </div>

          <div v-if="expandedSubId === s.id && subRubrics[s.id]" style="margin-top: 10px;">
            <InstructorRubricGrader v-model="subRubrics[s.id]" />
            <label class="tl-field-label" :for="`sub-fb-${s.id}`" style="margin-top: 8px;">Feedback</label>
            <textarea
              :id="`sub-fb-${s.id}`"
              v-model="subFeedback[s.id]"
              class="tl-textarea"
              style="min-height: 58px;"
              placeholder="Optional feedback on rubric performance..."
            />
            <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px;">
              <button
                v-if="s.status === 'needs-review'"
                type="button"
                class="tl-btn tl-btn-sm"
                @click="store.saveDraft(s.id, subRubrics[s.id], subFeedback[s.id])"
              >
                Save draft
              </button>
              <button
                type="button"
                class="tl-btn tl-btn-dark tl-btn-sm"
                @click="store.publishGrade(s.id, subRubrics[s.id], subFeedback[s.id])"
              >
                {{ s.status === 'graded' ? 'Update grade' : 'Publish grade' }}
              </button>
            </div>
          </div>
        </li>
      </ul>
      <p v-else class="tl-empty">
        {{ modalAssignment.graded >= modalAssignment.total && modalAssignment.total ? `All ${modalAssignment.total} submissions are graded and published.` : 'No submissions yet.' }}
      </p>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Done</button></div>
    </div>

    <!-- course -->
    <div v-else-if="modal.type === 'course'" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ course.title }}</h3>
        <button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ course.code }} · {{ course.term }}</dd>
        <dt>Section</dt><dd>{{ course.section }}</dd>
        <dt>Students</dt><dd>{{ course.students }}</dd>
        <dt>Assignments</dt><dd>{{ counts.all }} ({{ counts.published }} published, {{ counts.draft }} drafts)</dd>
      </dl>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Close</button></div>
    </div>
    </div>
  </Transition>
</template>
