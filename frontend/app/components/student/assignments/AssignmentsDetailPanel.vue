<script setup>
import { outcomeShortTag } from '~/utils/rubrics'

defineProps({
  assignment: { type: Object, required: true },
  statusMeta: { type: Object, required: true },
  callout: { type: Object, default: null },
  canSubmit: { type: Boolean, default: false },
  message: { type: Object, required: true }
})

const emit = defineEmits(['close', 'pick-file'])
</script>

<template>
  <aside class="asg-card asg-panel" aria-label="Assignment details">
    <div class="asg-panel-top">
      <span class="asg-eyebrow">ASSIGNMENT DETAILS</span>
      <button type="button" class="asg-icon-btn" aria-label="Close details" @click="emit('close')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>

    <span class="asg-pill" :class="statusMeta.cls">{{ statusMeta.label }}</span>
    <h2 class="asg-panel-title">{{ assignment.title }}</h2>
    <p class="asg-panel-course">{{ assignment.courseCode }} · {{ assignment.courseName }}</p>

    <div v-if="callout" class="asg-callout" :class="`asg-callout--${callout.tone}`">
      <div class="asg-callout-title">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
        </svg>
        {{ callout.title }}
      </div>
      <div class="asg-callout-line">{{ callout.when }}</div>
      <div class="asg-callout-meta">{{ callout.meta }}</div>
    </div>

    <h3 class="asg-h3">Description</h3>
    <p class="asg-text">{{ assignment.description || 'No description provided.' }}</p>

    <template v-if="assignment.instructions?.length">
      <h3 class="asg-h3">Instructions</h3>
      <ol class="asg-list">
        <li v-for="(step, i) in assignment.instructions" :key="i">{{ step }}</li>
      </ol>
    </template>

    <template v-if="assignment.rubric?.length">
      <h3 class="asg-h3">Grading rubric ({{ assignment.points }} pts)</h3>
      <ul class="asg-rubric">
        <li v-for="c in assignment.rubric" :key="c.id" class="asg-rubric-item">
          <div class="asg-rubric-top">
            <span class="asg-co-pill" :title="c.courseOutcome">{{ outcomeShortTag(c.courseOutcome) }}</span>
            <strong>{{ c.criterion }}</strong>
            <span class="asg-rubric-pts">{{ c.maxScore }} pts</span>
          </div>
          <small v-if="c.description" class="asg-rubric-desc">{{ c.description }}</small>
        </li>
      </ul>
    </template>

    <template v-if="assignment.files?.length">
      <h3 class="asg-h3">Attached files</h3>
      <ul class="asg-files">
        <li v-for="f in assignment.files" :key="f.name" class="asg-file">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" />
          </svg>
          <div class="asg-file-info">
            <strong>{{ f.name }}</strong>
            <small>{{ f.size }}</small>
          </div>
          <a :href="f.url" download class="asg-icon-btn" :aria-label="`Download ${f.name}`">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />
            </svg>
          </a>
        </li>
      </ul>
    </template>

    <template v-if="assignment.feedback">
      <h3 class="asg-h3">Instructor feedback</h3>
      <p class="asg-text">{{ assignment.feedback.text }}</p>
    </template>

    <button v-if="canSubmit" type="button" class="asg-submit" @click="emit('pick-file')">
      {{ assignment.status === 'needs-revision' ? 'Resubmit Assignment' : 'Submit Assignment' }}
    </button>
    <p v-else class="asg-done">
      {{
        assignment.status === 'graded'
          ? 'Graded · no further submission needed.'
          : `Submission received${assignment.fileName ? ` (${assignment.fileName})` : ''}.`
      }}
    </p>

    <p v-if="message.text" class="asg-msg" :class="`is-${message.type}`" role="status">{{ message.text }}</p>
    <p class="asg-hint">PDF, DOC, DOCX, PPTX, JPG, PNG, ZIP · Maximum 20 MB</p>
  </aside>
</template>
