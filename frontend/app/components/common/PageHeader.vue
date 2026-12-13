<script setup lang="ts">
import { DEFAULT_SEMESTER, SEMESTERS } from '~/constants/semesters'

withDefaults(defineProps<{
  title?: string
  subtitle?: string
  semesters?: string[]
  modelValue?: string
}>(), {
  title: 'My Courses',
  subtitle: 'Your semester, organized. Explore your courses and keep learning.',
  semesters: () => [...SEMESTERS],
  modelValue: DEFAULT_SEMESTER
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <header class="page-header">
    <div class="page-header__text">
      <h1>{{ title }}</h1>
      <p>{{ subtitle }}</p>
    </div>

    <div class="semester">
      <label for="semester">Semester</label>
      <select
        id="semester"
        :value="modelValue"
        @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="sem in semesters" :key="sem" :value="sem">{{ sem }}</option>
      </select>
    </div>
  </header>
</template>
