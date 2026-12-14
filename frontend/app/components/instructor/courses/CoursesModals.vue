<script setup>
import { X } from 'lucide-vue-next'

const props = defineProps({
  modal: { type: Object, default: null },
  selectedCourse: { type: Object, default: null },
  modalCourse: { type: Object, default: null },
  modalAssignment: { type: Object, default: null },
  modalStudent: { type: Object, default: null },
  courseStudents: { type: Array, required: true },
  statusMap: { type: Object, required: true },
  store: { type: Object, required: true }
})

const newStudent = ref('')
const score = ref('')
const pendingConfirm = ref(null)

watch(
  () => props.modal,
  (m) => {
    pendingConfirm.value = null
    if (m?.type === 'view-student') score.value = props.modalStudent?.score ?? ''
    if (m?.type === 'roster') {
      newStudent.value = ''
      if (props.store.assignError !== undefined) props.store.assignError = ''
      const currentCourseId = m?.id ?? props.selectedCourse?.id ?? props.store.selectedCourseId
      if (typeof props.store.load === 'function') {
        Promise.resolve(props.store.load(true))
          .then(() => {
            if (currentCourseId != null && typeof props.store.selectCourse === 'function') {
              props.store.selectCourse(currentCourseId)
            }
          })
          .catch(() => {})
      }
    }
  }
)

const assignableCourses = computed(() => {
  const active = props.store.activeCourses
  if (Array.isArray(active) && active.length) return active
  return props.selectedCourse ? [props.selectedCourse] : []
})

function onChangeTargetCourse(event) {
  const nextId = event?.target?.value
  if (!nextId) return
  pendingConfirm.value = null
  if (typeof props.store.selectCourse === 'function') {
    props.store.selectCourse(nextId)
  }
}

const suggestedStudents = computed(() => {
  const list = props.store.unenrolledStudents ?? []
  const q = newStudent.value.trim().toLowerCase()
  if (!q) return list
  return list.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      (s.email && s.email.toLowerCase().includes(q)) ||
      (s.studentId && s.studentId.toLowerCase().includes(q)) ||
      (s.department && s.department.toLowerCase().includes(q))
  )
})

function submitStudent() {
  const raw = newStudent.value.trim()
  if (!raw) return
  const q = raw.toLowerCase()
  const match = (props.store.unenrolledStudents ?? []).find(
    (s) =>
      s.name.toLowerCase() === q ||
      (s.email && s.email.toLowerCase() === q) ||
      (s.studentId && s.studentId.toLowerCase() === q)
  )
  pendingConfirm.value = null
  if (props.store.addStudent(match ?? raw)) {
    newStudent.value = ''
  }
}

function enrollSuggested(student) {
  pendingConfirm.value = null
  if (props.store.addStudent(student)) {
    newStudent.value = ''
  }
}

function requestRemove(student) {
  pendingConfirm.value = {
    type: 'remove',
    target: student.id,
    label: student.name,
  }
}

function confirmRosterAction() {
  if (!pendingConfirm.value) return
  const action = pendingConfirm.value
  pendingConfirm.value = null
  if (action.type === 'add') {
    if (props.store.addStudent(action.target)) newStudent.value = ''
  } else if (action.type === 'remove') {
    props.store.removeStudent(action.target)
  }
}
</script>

<template>
  <Transition name="turnly-modal">
    <div v-if="modal" class="tl-overlay" @click.self="store.closeModal()">
    <!-- manage course -->
    <div v-if="modal.type === 'manage-course' && modalCourse" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head"><h3>{{ modalCourse.title }}</h3><button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ modalCourse.code }} · {{ modalCourse.term }}</dd>
        <dt>Section</dt><dd>{{ modalCourse.section }}</dd>
        <dt>Students</dt><dd>{{ modalCourse.students }}</dd>
        <dt>Published</dt><dd>{{ modalCourse.publishedAssignments }} assignments</dd>
        <dt>Enrollment code</dt><dd>{{ modalCourse.enrollmentCode }}</dd>
      </dl>
      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="store.closeModal()">Close</button>
        <button
          v-if="!modalCourse.archived"
          type="button"
          class="tl-btn"
          @click="store.openRosterForCourse(modalCourse.id)"
        >
          Assign students
        </button>
        <button type="button" class="tl-btn tl-btn-dark" @click="store.toggleArchive(modalCourse.id)">{{ modalCourse.archived ? 'Restore course' : 'Archive course' }}</button>
      </div>
    </div>

    <!-- assignment -->
    <div v-else-if="modal.type === 'assignment' && modalAssignment" class="tl-modal" role="dialog" aria-modal="true">
      <div class="tl-modal-head"><h3>{{ modalAssignment.title }}</h3><button class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <p class="tl-meta">Due {{ modalAssignment.due }}</p>
      <div class="tl-progress-row"><span>{{ modalAssignment.submitted }} / {{ modalAssignment.total }} submitted</span><span>{{ Math.round(modalAssignment.submitted / modalAssignment.total * 100) }}%</span></div>
      <div class="tl-bar"><i :style="{ width: `${modalAssignment.submitted / modalAssignment.total * 100}%` }" /></div>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Close</button></div>
    </div>

    <!-- view student -->
    <form v-else-if="modal.type === 'view-student' && modalStudent" class="tl-modal" role="dialog" aria-modal="true" @submit.prevent="store.markReviewed(modalStudent.id, score)">
      <div class="tl-modal-head"><h3>{{ modalStudent.name }}</h3><button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button></div>
      <dl class="tl-dl">
        <dt>Course</dt><dd>{{ selectedCourse.code }} · {{ modalStudent.section }}</dd>
        <dt>Report</dt><dd>{{ modalStudent.report }}</dd>
        <dt>SQL practice</dt><dd>{{ modalStudent.sql }}</dd>
        <dt>Status</dt><dd><span class="tl-pill" :class="statusMap[modalStudent.reviewStatus][1]"><span class="tl-dot" /> {{ statusMap[modalStudent.reviewStatus][0] }}</span></dd>
      </dl>
      <template v-if="modalStudent.reviewStatus !== 'not-submitted'">
        <label class="tl-field-label" for="f-score">Score (out of 100)</label>
        <input id="f-score" v-model="score" class="tl-input" type="number" min="0" max="100" placeholder="90" />
      </template>
      <p v-else class="tl-meta">This student has not submitted the report yet.</p>
      <div class="tl-modal-foot">
        <button type="button" class="tl-btn" @click="store.closeModal()">Cancel</button>
        <button class="tl-btn tl-btn-dark" :disabled="modalStudent.reviewStatus === 'not-submitted'">{{ modalStudent.reviewStatus === 'reviewed' ? 'Update score' : 'Mark as reviewed' }}</button>
      </div>
    </form>

    <!-- roster -->
    <div v-else-if="modal.type === 'roster' && selectedCourse" class="tl-modal tl-modal-wide" role="dialog" aria-modal="true" aria-labelledby="tl-roster-modal-title">
      <div class="tl-modal-head">
        <div>
          <p class="tl-modal-kicker">{{ selectedCourse.code }} · {{ selectedCourse.term }} · {{ selectedCourse.section }}</p>
          <h3 id="tl-roster-modal-title">Assign Students to {{ selectedCourse.title }}</h3>
        </div>
        <button type="button" class="tl-icon-btn" aria-label="Close" @click="store.closeModal()"><X :size="16" /></button>
      </div>

      <p v-if="store.assignError" class="tl-roster-alert" role="alert">{{ store.assignError }}</p>

      <div v-if="assignableCourses.length > 1" class="tl-target-course">
        <label class="tl-field-label" for="tl-target-course-select">Target Course</label>
        <select
          id="tl-target-course-select"
          class="tl-input"
          :value="String(selectedCourse.id)"
          @change="onChangeTargetCourse"
        >
          <option v-for="c in assignableCourses" :key="c.id" :value="String(c.id)">
            {{ c.code }} — {{ c.title }} ({{ c.section }} · {{ c.students }} enrolled)
          </option>
        </select>
      </div>

      <form class="tl-inline" @submit.prevent="submitStudent">
        <input v-model="newStudent" class="tl-input" placeholder="Search or add student by name, ID, or email..." aria-label="Student name" />
        <button type="submit" class="tl-btn tl-btn-dark" :disabled="store.assigning || !newStudent.trim()">Assign</button>
      </form>

      <div class="tl-suggest-wrap">
        <div class="tl-suggest-head">
          <span>Available students (not enrolled)</span>
          <small>{{ suggestedStudents.length }}</small>
        </div>
        <ul v-if="suggestedStudents.length" class="tl-list tl-suggest-list">
          <li v-for="s in suggestedStudents" :key="s.id">
            <span>
              <b>{{ s.name }}</b>
              <small>{{ [s.studentId, s.department, s.email].filter(Boolean).join(' · ') || 'Student account' }}</small>
            </span>
            <button type="button" class="tl-suggest-add" :disabled="store.assigning" @click="enrollSuggested(s)">+ Assign</button>
          </li>
        </ul>
        <p v-else class="tl-suggest-empty">
          {{ newStudent.trim() ? 'No unenrolled students match your search.' : 'All students are already enrolled in this course.' }}
        </p>
      </div>

      <Transition name="turnly-fade">
        <div v-if="pendingConfirm" class="tl-confirm-box" :class="{ 'is-danger': pendingConfirm.type === 'remove' }" role="alertdialog" aria-live="polite">
          <p>
            <template v-if="pendingConfirm.type === 'add'">
              Enroll <strong>{{ pendingConfirm.label }}</strong> into <strong>{{ selectedCourse.code }}</strong>?
            </template>
            <template v-else>
              Remove <strong>{{ pendingConfirm.label }}</strong> from <strong>{{ selectedCourse.code }}</strong>?
            </template>
          </p>
          <div class="tl-confirm-actions">
            <button type="button" class="tl-btn" @click="pendingConfirm = null">Cancel</button>
            <button
              type="button"
              class="tl-btn"
              :class="pendingConfirm.type === 'remove' ? 'tl-btn-danger' : 'tl-btn-dark'"
              @click="confirmRosterAction"
            >
              {{ pendingConfirm.type === 'remove' ? 'Confirm remove' : 'Confirm enroll' }}
            </button>
          </div>
        </div>
      </Transition>

      <p class="tl-suggest-label">Enrolled in {{ selectedCourse.code }}</p>
      <ul class="tl-list">
        <li v-for="s in courseStudents" :key="s.id"><span><b>{{ s.name }}</b><small>{{ s.section }}</small></span><button type="button" class="tl-link" @click="requestRemove(s)">Remove</button></li>
        <li v-if="!courseStudents.length" class="tl-empty">No students yet.</li>
      </ul>
      <p class="tl-meta">{{ selectedCourse.students }} enrolled · {{ courseStudents.length }} listed here</p>
      <div class="tl-modal-foot"><button class="tl-btn tl-btn-dark" @click="store.closeModal()">Done</button></div>
    </div>
    </div>
  </Transition>
</template>
