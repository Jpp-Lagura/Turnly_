<script setup>
defineProps({
  modelValue: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <fieldset class="roles">
    <legend>I am a</legend>

    <div class="role-grid">
      <div class="role">
        <input
          id="role-student"
          type="radio"
          name="role"
          value="student"
          :checked="modelValue === 'student'"
          @change="emit('update:modelValue', 'student')"
        >

        <label for="role-student">
          <span class="role-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="m2 9 10-5 10 5-10 5z" />
              <path d="M6 11.5V16c0 1.2 2.7 3 6 3s6-1.8 6-3v-4.5" />
            </svg>
          </span>

          <span class="role-tx">
            <b>Student</b>
          </span>
        </label>
      </div>

      <div class="role">
        <input
          id="role-instructor"
          type="radio"
          name="role"
          value="instructor"
          :checked="modelValue === 'instructor'"
          @change="emit('update:modelValue', 'instructor')"
        >

        <label for="role-instructor">
          <span class="role-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <path d="M8 20h8M12 16v4" />
            </svg>
          </span>

          <span class="role-tx">
            <b>Instructor</b>
          </span>
        </label>
      </div>

    </div>
  </fieldset>
</template>
