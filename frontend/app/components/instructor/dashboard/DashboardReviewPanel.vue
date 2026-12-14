<script setup>
import { FileText, Eye } from 'lucide-vue-next'

const props = defineProps({
  selected: { type: Object, required: true },
  position: { type: Number, required: true },
  toReviewCount: { type: Number, required: true },
  reviewMeta: { type: Object, required: true },
  draft: { type: Object, required: true }
})

const emit = defineEmits(['update-draft', 'publish', 'save-draft', 'open-pdf'])

const rubricRows = computed({
  get: () => props.draft.rubricRows ?? props.selected?.rubricRows ?? [],
  set: (v) => emit('update-draft', { rubricRows: v })
})
const feedback = computed({
  get: () => props.draft.feedback ?? '',
  set: (v) => emit('update-draft', { feedback: v })
})
</script>

<template>
  <section class="tl-card tl-panel">
    <div class="tl-review-head">
      <h2>Review &amp; Grade</h2>
      <span class="tl-sub" style="margin:0">{{ position }} of {{ toReviewCount }}</span>
    </div>

    <div class="tl-student">
      <span class="tl-avatar">{{ selected.initials }}</span>
      <div><b>{{ selected.name }}</b><small>Submitted {{ selected.submittedAt }}</small></div>
    </div>
    <div class="tl-review-title">{{ reviewMeta.assignment }}</div>
    <div class="tl-review-sub">{{ reviewMeta.course }} · Due {{ reviewMeta.due }}</div>

    <button
      v-if="selected.file"
      type="button"
      class="tl-file-btn"
      @click="emit('open-pdf')"
    >
      <span class="tl-file-btn-left">
        <span class="tl-file-ic"><FileText :size="14" /></span>
        <span>
          {{ selected.file }}
          <template v-if="selected.size"> · {{ selected.size }}</template>
          <template v-if="selected.pages"> · {{ selected.pages }} page{{ Number(selected.pages) === 1 ? '' : 's' }}</template>
        </span>
      </span>
      <span class="tl-file-view"><Eye :size="13" /> View {{ selected.format || 'Document' }}</span>
    </button>

    <template v-if="selected.note">
      <span class="tl-field-label">Student's note</span>
      <p class="tl-note">“{{ selected.note }}”</p>
    </template>

    <InstructorRubricGrader v-model="rubricRows" title="Rubric &amp; Course Outcomes" />
    <p class="tl-hint">
      {{ selected.draftScore != null ? `Draft saved (${selected.draftScore} / ${reviewMeta.maxPoints || 100}) · not yet visible to the student` : 'Enter scores per criterion · draft is hidden from the student' }}
    </p>

    <label class="tl-field-label" for="fb">Feedback</label>
    <textarea id="fb" v-model="feedback" class="tl-textarea" :placeholder="reviewMeta.feedbackPlaceholder" />

    <div class="tl-actions">
      <button class="tl-btn tl-btn-dark" @click="emit('publish')">Publish Grade</button>
      <button class="tl-btn" @click="emit('save-draft')">Save Draft</button>
    </div>
  </section>
</template>
