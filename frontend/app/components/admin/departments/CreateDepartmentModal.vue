<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { Plus, RefreshCw, X } from 'lucide-vue-next'
import { useFocusTrap } from '~/composables/useFocusTrap'

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  error: { type: String, default: '' },
  instructors: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'submit'])

const modalRef = ref(null)
const localError = ref('')
const form = reactive({ departmentName: '', code: '', description: '', instructorUserId: '' })
const isOpen = computed(() => props.open)

useFocusTrap(modalRef, isOpen, {
  onClose: closeModal,
  initialFocusSelector: '#department-name',
})

watch(() => props.open, (open) => {
  if (!open) return
  form.departmentName = ''
  form.code = ''
  form.description = ''
  form.instructorUserId = ''
  localError.value = ''
})

function closeModal() {
  if (!props.saving) emit('close')
}

function submitForm() {
  const departmentName = form.departmentName.trim()
  const code = form.code.trim().toUpperCase()
  localError.value = ''

  if (!departmentName) {
    localError.value = 'Enter a department name.'
    return
  }
  if (code && !/^[A-Z0-9-]+$/.test(code)) {
    localError.value = 'Use only letters, numbers, and hyphens in the code.'
    return
  }

  emit('submit', {
    departmentName,
    ...(code ? { code } : {}),
    ...(form.description.trim() ? { description: form.description.trim() } : {}),
    ...(form.instructorUserId ? { instructorUserId: form.instructorUserId } : {}),
  })
}
</script>

<template>
  <div v-if="open" class="dept-modal-backdrop" @click.self="closeModal">
    <section
      ref="modalRef"
      class="dept-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dept-modal-title"
    >
      <header class="dept-modal-head">
        <div>
          <h2 id="dept-modal-title">Create Department</h2>
          <p>Add a new academic department to organize courses and faculty.</p>
        </div>
        <button
          class="dept-icon-button"
          type="button"
          aria-label="Close dialog"
          :disabled="saving"
          @click="closeModal"
        >
          <X :size="17" />
        </button>
      </header>
      <form @submit.prevent="submitForm">
        <label class="dept-field" for="department-name">
          <span>Department Name</span>
          <input
            id="department-name"
            v-model="form.departmentName"
            maxlength="150"
            placeholder="e.g., Data Science"
            required
          >
        </label>
        <label class="dept-field" for="department-code">
          <span>Code <small>Optional</small></span>
          <input id="department-code" v-model="form.code" maxlength="20" placeholder="E.g., DS">
        </label>
        <label class="dept-field" for="department-description">
          <span>Description</span>
          <textarea
            id="department-description"
            v-model="form.description"
            rows="3"
            placeholder="Focus area, degree tracks, or administrative notes..."
          />
        </label>
        <label class="dept-field" for="department-instructor">
          <span>Assign Instructor <small>Optional</small></span>
          <select id="department-instructor" v-model="form.instructorUserId">
            <option value="">No instructor</option>
            <option
              v-for="instructor in instructors"
              :key="instructor.userId"
              :value="String(instructor.userId)"
            >
              {{ instructor.name }}{{ instructor.department ? ` · ${instructor.department}` : '' }}
            </option>
          </select>
        </label>
        <p v-if="localError || error" class="dept-form-error" role="alert">
          {{ localError || error }}
        </p>
        <footer class="dept-modal-actions">
          <button class="dept-button dept-button-secondary" type="button" :disabled="saving" @click="closeModal">
            Cancel
          </button>
          <button class="dept-button dept-button-primary" type="submit" :disabled="saving">
            <Plus v-if="!saving" :size="14" />
            <RefreshCw v-else :size="14" class="is-spinning" />
            {{ saving ? 'Creating...' : 'Create Department' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>

<style scoped>
.dept-modal-backdrop { position: fixed; z-index: 70; inset: 0; display: grid; place-items: center; padding: 18px; background: #0b1220a6; }
.dept-modal { width: min(100%, 440px); max-height: calc(100vh - 32px); overflow-y: auto; border: 1px solid #e5e9f0; border-radius: 12px; background: #fff; color: #0f172a; box-shadow: 0 24px 80px #0b12204a; font-family: Inter, system-ui, sans-serif; }
.dept-modal-head, .dept-modal-actions { display: flex; align-items: center; }
.dept-modal-head { justify-content: space-between; gap: 12px; padding: 17px 19px; border-bottom: 1px solid #edf0f5; }
.dept-modal-head h2 { margin: 0 0 4px; font-size: 16px; }
.dept-modal-head p { margin: 0; color: #778198; font-size: 11px; }
.dept-icon-button { width: 29px; height: 29px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: #6b7280; cursor: pointer; }
.dept-icon-button:hover:not(:disabled) { background: #f1f3f7; }
.dept-icon-button:disabled { opacity: .6; cursor: wait; }
.dept-modal form { padding: 17px 19px 18px; }
.dept-field { display: grid; gap: 6px; margin-bottom: 13px; color: #28334a; font-size: 11px; font-weight: 600; }
.dept-field small { color: #8992a4; font-weight: 400; }
.dept-field input, .dept-field select, .dept-field textarea { width: 100%; border: 1px solid #e1e6ee; border-radius: 7px; padding: 9px 10px; outline: none; background: white; color: #263248; font: 11px Inter, sans-serif; }
.dept-field input:focus, .dept-field select:focus, .dept-field textarea:focus { border-color: #6366f1; box-shadow: 0 0 0 3px #6366f11a; }
.dept-field textarea { min-height: 72px; resize: vertical; }
.dept-form-error { margin: 0 0 12px; color: #b42318; font-size: 11px; }
.dept-modal-actions { justify-content: flex-end; gap: 8px; padding-top: 3px; }
.dept-button { min-height: 37px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 1px solid #e3e7ef; border-radius: 8px; padding: 0 13px; font: 600 12px Inter, sans-serif; cursor: pointer; }
.dept-button:disabled { opacity: .6; cursor: wait; }
.dept-button-secondary { background: white; color: #273148; }
.dept-button-secondary:hover:not(:disabled) { background: #f4f6fa; }
.dept-button-primary { border-color: #111827; background: #111827; color: white; }
.dept-button-primary:hover:not(:disabled) { background: #263248; }
.is-spinning { animation: dept-spin .8s linear infinite; }
@keyframes dept-spin { to { transform: rotate(360deg); } }
</style>
