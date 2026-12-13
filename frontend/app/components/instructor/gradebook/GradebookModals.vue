<script setup>
import { reactive, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { buildSubmissionRubricRows, evaluateRubricEntry } from '~/utils/rubrics'

const props = defineProps({
  modal: { type: Object, default: null },
  course: { type: Object, required: true },
  assignments: { type: Array, required: true },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save-grades'])

const scores = reactive({})
const rubricMap = reactive({})
const expandedAssignId = ref(null)

watch(
  () => props.modal,
  (m) => {
    expandedAssignId.value = null
    if (m?.type === 'edit' && m.record) {
      for (const a of props.assignments) {
        const entry = m.record.scores?.[a.id]
        const initVal = entry?.score ?? entry?.draftScore ?? ''
        scores[a.id] = initVal
        rubricMap[a.id] = buildSubmissionRubricRows(
          a.rubric || [],
          entry?.rubricRows || [],
          initVal
        )
      }
      expandedAssignId.value = props.assignments[0]?.id ?? null
    }
  }
)

function updateAssignmentRubric(assignmentId, rows) {
  rubricMap[assignmentId] = rows
  const check = evaluateRubricEntry(rows)
  scores[assignmentId] = check.anyFilled ? check.total : ''
}

function entryStatusLabel(record, assignmentId) {
  const entry = record?.scores?.[assignmentId]
  if (!entry || entry.status === 'missing') return 'Not submitted'
  if (entry.status === 'graded') return 'Published'
  if (entry.draftScore != null) return 'Draft saved'
  return 'Needs review'
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="tl-overlay" @click.self="emit('close')">
    <!-- Edit student grades -->
    <div
      v-if="modal.type === 'edit' && modal.record"
      class="tl-modal tl-modal-wide"
      role="dialog"
      aria-modal="true"
    >
      <div class="tl-modal-head">
        <h3>Edit grades · {{ modal.record.name }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>

      <p class="tl-gb-sub">{{ course.code }} · {{ modal.record.section }}</p>

      <div class="tl-gb-edit-list">
        <div v-for="a in assignments" :key="a.id" class="tl-gb-edit-row">
          <div class="tl-gb-edit-top">
            <b>{{ a.title }}</b>
            <div style="display: flex; align-items: center; gap: 6px;">
              <button
                type="button"
                class="tl-btn tl-btn-sm"
                @click="expandedAssignId = expandedAssignId === a.id ? null : a.id"
              >
                {{ expandedAssignId === a.id ? 'Hide rubric' : 'Rubric' }}
              </button>
              <span class="tl-pill tl-pill-dark">{{ entryStatusLabel(modal.record, a.id) }}</span>
            </div>
          </div>
          <div class="tl-gb-edit-input">
            <input
              v-model="scores[a.id]"
              class="tl-input"
              type="number"
              min="0"
              :max="a.points"
              placeholder="Score"
              :aria-label="`Score for ${a.title}`"
            />
            <span>/ {{ a.points }} points</span>
          </div>
          <div v-if="expandedAssignId === a.id && rubricMap[a.id]" style="margin-top: 8px;">
            <InstructorRubricGrader
              :model-value="rubricMap[a.id]"
              :title="`${a.title} rubric`"
              @update:model-value="(rows) => updateAssignmentRubric(a.id, rows)"
            />
          </div>
        </div>
      </div>

      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="emit('close')">Cancel</button>
        <button
          type="button"
          class="tl-btn"
          :disabled="saving"
          @click="emit('save-grades', modal.record.id, { ...scores }, false, { ...rubricMap })"
        >
          Save draft
        </button>
        <button
          type="button"
          class="tl-btn tl-btn-dark"
          :disabled="saving"
          @click="emit('save-grades', modal.record.id, { ...scores }, true, { ...rubricMap })"
        >
          {{ saving ? 'Publishing...' : 'Publish grades' }}
        </button>
      </div>
    </div>

    <!-- Course info -->
    <div v-else-if="modal.type === 'course'" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ course.title }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>
      <dl class="tl-dl">
        <dt>Course code</dt>
        <dd>{{ course.code }}</dd>
        <dt>Term</dt>
        <dd>{{ course.term }}</dd>
        <dt>Section</dt>
        <dd>{{ course.section }}</dd>
        <dt>Enrolled</dt>
        <dd>{{ course.students }} students</dd>
      </dl>
      <div class="tl-modal-foot">
        <NuxtLink to="/instructor/mycourses" class="tl-btn" style="text-decoration: none;" @click="emit('close')">
          Go to My Courses
        </NuxtLink>
        <button type="button" class="tl-btn tl-btn-dark" @click="emit('close')">Done</button>
      </div>
    </div>
    </div>
  </Transition>
</template>
