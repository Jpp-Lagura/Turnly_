<script setup>
import { reactive, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { EVENT_TYPES } from '~/stores/instructor-calendar'

const props = defineProps({
  modal: { type: Object, default: null },
  course: { type: Object, required: true },
  courseOptions: { type: Array, required: true },
  selectedDateKey: { type: String, required: true },
  saving: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'create-event', 'update-event', 'delete-event', 'open-edit'])

const form = reactive({
  title: '',
  date: '',
  time: '14:00',
  type: 'event',
  courseCode: '',
  notes: ''
})
const error = ref('')

watch(
  () => props.modal,
  (m) => {
    error.value = ''
    if (!m) return
    if (m.type === 'create-event') {
      Object.assign(form, {
        title: '',
        date: props.selectedDateKey,
        time: '14:00',
        type: 'event',
        courseCode: props.courseOptions[0]?.code || props.course.code || 'CS 201',
        notes: ''
      })
    } else if (m.type === 'edit-event' && m.item) {
      Object.assign(form, {
        title: m.item.title || '',
        date: m.item.dateKey || props.selectedDateKey,
        time: m.item.time || '14:00',
        type: m.item.type || 'event',
        courseCode: m.item.courseCode || props.course.code || 'CS 201',
        notes: m.item.notes || ''
      })
    }
  }
)

function submitForm() {
  if (!form.title.trim() || !form.date) {
    error.value = 'Please provide an event title and date.'
    return
  }
  if (props.modal?.type === 'create-event') {
    emit('create-event', { ...form })
  } else if (props.modal?.type === 'edit-event' && props.modal?.item) {
    emit('update-event', props.modal.item.rawId, { ...form })
  }
}

function formatDisplayDate(dateObj, timeLabel) {
  if (!dateObj) return ''
  const d = dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
  return timeLabel ? `${d} · ${timeLabel}` : d
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="tl-overlay" @click.self="emit('close')">
    <!-- Create / Edit Event -->
    <form
      v-if="modal.type === 'create-event' || modal.type === 'edit-event'"
      class="tl-modal"
      role="dialog"
      aria-modal="true"
      @submit.prevent="submitForm"
    >
      <div class="tl-modal-head">
        <h3>{{ modal.type === 'create-event' ? 'Add calendar event' : 'Edit calendar event' }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>

      <label class="tl-field-label" for="cal-ev-title">Event title</label>
      <input
        id="cal-ev-title"
        v-model="form.title"
        class="tl-input"
        placeholder="Office hours or lab review"
      />

      <div class="tl-two">
        <div>
          <label class="tl-field-label" for="cal-ev-date">Date</label>
          <input id="cal-ev-date" v-model="form.date" class="tl-input" type="date" />
        </div>
        <div>
          <label class="tl-field-label" for="cal-ev-time">Time</label>
          <input id="cal-ev-time" v-model="form.time" class="tl-input" type="time" />
        </div>
      </div>

      <div class="tl-two">
        <div>
          <label class="tl-field-label" for="cal-ev-type">Category</label>
          <select id="cal-ev-type" v-model="form.type" class="tl-input">
            <option v-for="t in EVENT_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </div>
        <div>
          <label class="tl-field-label" for="cal-ev-course">Course</label>
          <select id="cal-ev-course" v-model="form.courseCode" class="tl-input">
            <option v-for="c in courseOptions" :key="c.code" :value="c.code">{{ c.code }}</option>
          </select>
        </div>
      </div>

      <label class="tl-field-label" for="cal-ev-notes">Notes</label>
      <textarea
        id="cal-ev-notes"
        v-model="form.notes"
        class="tl-textarea"
        placeholder="Room, agenda, or reminder details..."
      />

      <p v-if="error" class="tl-error" role="alert">{{ error }}</p>

      <div class="tl-modal-foot tl-between">
        <button
          v-if="modal.type === 'edit-event' && modal.item"
          type="button"
          class="tl-btn tl-btn-danger"
          :disabled="saving"
          @click="emit('delete-event', modal.item.rawId)"
        >
          Delete
        </button>
        <span v-else />

        <div class="tl-modal-actions">
          <button type="button" class="tl-btn" @click="emit('close')">Cancel</button>
          <button type="submit" class="tl-btn tl-btn-dark" :disabled="saving">
            {{ saving ? 'Saving...' : modal.type === 'create-event' ? 'Add event' : 'Save changes' }}
          </button>
        </div>
      </div>
    </form>

    <!-- Event Detail -->
    <div v-else-if="modal.type === 'event-detail' && modal.item" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ modal.item.title }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>
      <dl class="tl-dl">
        <dt>Course</dt>
        <dd>{{ modal.item.courseCode }}</dd>
        <dt>When</dt>
        <dd>{{ formatDisplayDate(modal.item.dateObj, modal.item.timeLabel) }}</dd>
        <dt>Category</dt>
        <dd>{{ EVENT_TYPES.find((t) => t.value === modal.item.type)?.label || 'Event' }}</dd>
        <dt v-if="modal.item.notes">Notes</dt>
        <dd v-if="modal.item.notes">{{ modal.item.notes }}</dd>
      </dl>
      <div class="tl-modal-foot tl-between">
        <button
          type="button"
          class="tl-btn tl-btn-danger"
          :disabled="saving"
          @click="emit('delete-event', modal.item.rawId)"
        >
          Delete
        </button>
        <div class="tl-modal-actions">
          <button type="button" class="tl-btn" @click="emit('open-edit', modal.item)">Edit</button>
          <button type="button" class="tl-btn tl-btn-dark" @click="emit('close')">Done</button>
        </div>
      </div>
    </div>

    <!-- Assignment Detail -->
    <div v-else-if="modal.type === 'assignment-detail' && modal.item" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head">
        <h3>{{ modal.item.title }}</h3>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>
      <dl class="tl-dl">
        <dt>Course</dt>
        <dd>{{ modal.item.courseCode }} · {{ modal.item.section }}</dd>
        <dt>Due</dt>
        <dd>{{ formatDisplayDate(modal.item.dateObj, modal.item.timeLabel) }}</dd>
        <dt>Submissions</dt>
        <dd>{{ modal.item.submitted }} / {{ modal.item.total }} submitted</dd>
        <dt>Grading</dt>
        <dd>{{ modal.item.graded }} graded · {{ modal.item.needReview }} awaiting review</dd>
        <dt v-if="modal.item.description">Overview</dt>
        <dd v-if="modal.item.description">{{ modal.item.description }}</dd>
      </dl>
      <div class="tl-modal-foot">
        <NuxtLink to="/instructor/assignments" class="tl-btn" style="text-decoration: none;" @click="emit('close')">
          Open Assignments
        </NuxtLink>
        <NuxtLink to="/instructor/submissions" class="tl-btn tl-btn-dark" style="text-decoration: none;" @click="emit('close')">
          Review Submissions
        </NuxtLink>
      </div>
    </div>

    <!-- Course Details -->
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
