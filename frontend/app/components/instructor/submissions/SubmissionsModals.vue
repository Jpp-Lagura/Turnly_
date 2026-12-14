<script setup>
import { X, FileText, Eye } from 'lucide-vue-next'

const props = defineProps({
  modal: { type: Object, default: null },
  selected: { type: Object, default: null },
  assignment: { type: Object, required: true },
  course: { type: Object, required: true },
  assignmentCount: { type: Number, required: true },
  rubricRows: { type: Array, default: () => [] },
  feedback: { type: String, default: '' },
  store: { type: Object, required: true }
})

const emit = defineEmits(['update:rubricRows', 'update:feedback', 'open-pdf'])

const rubricModel = computed({
  get: () => props.rubricRows,
  set: (v) => emit('update:rubricRows', v)
})
const feedbackModel = computed({
  get: () => props.feedback,
  set: (v) => emit('update:feedback', v)
})
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="tl-overlay" @click.self="store.closeModal()">
    <form v-if="modal.type === 'review' && selected" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true" @submit.prevent="store.publishGrade(selected.id, rubricRows, feedback)">
      <div class="tl-modal-head">
        <h3>{{ selected.name }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <p class="tl-sub">{{ assignment.title }} · {{ course.code }} · Submitted {{ selected.atLabel }}</p>
      <button
        v-if="selected.file"
        type="button"
        class="tl-file-btn"
        @click="emit('open-pdf', selected)"
      >
        <span class="tl-file-btn-left">
          <span class="tl-file-ic"><FileText :size="14" /></span>
          <span>
            {{ selected.file }}
            <template v-if="selected.size"> · {{ selected.size }}</template>
            <template v-if="selected.pages"> · {{ selected.pages }} page{{ Number(selected.pages) === 1 ? '' : 's' }}</template>
          </span>
        </span>
        <span class="tl-file-view"><Eye :size="13" /> View {{ selected.fileType || 'Document' }}</span>
      </button>
      <p v-if="selected.note" class="tl-quote">“{{ selected.note }}”</p>
      <InstructorRubricGrader v-model="rubricModel" title="Rubric &amp; Course Outcomes" />
      <label class="tl-field-label" for="m-fb">Feedback</label>
      <textarea id="m-fb" v-model="feedbackModel" class="tl-textarea" placeholder="Clear ER diagram and thoughtful normalization. Add a brief explanation of your indexing strategy." />
      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button>
        <button v-if="selected.status === 'needs-review'" type="button" class="tl-btn" @click="store.saveDraft(selected.id, rubricRows, feedback)">Save draft</button>
        <button class="tl-btn tl-btn-dark">{{ selected.status === 'graded' ? 'Update grade' : 'Publish grade' }}</button>
      </div>
    </form>

    <div v-else-if="modal.type === 'course'" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ course.title }}</h3>
        <button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ course.code }} · {{ course.term }}</dd>
        <dt>Section</dt><dd>{{ course.section }}</dd>
        <dt>Students</dt><dd>{{ course.students }}</dd>
        <dt>Assignments</dt><dd>{{ assignmentCount }}</dd>
      </dl>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Close</button></div>
    </div>
    </div>
  </Transition>
</template>
