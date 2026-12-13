<script setup>
import { BookOpen, ChevronDown } from 'lucide-vue-next'

defineProps({
  course: { type: Object, required: true },
  sectionClass: { type: String, default: 'tl-banner' },
  showManage: { type: Boolean, default: true },
})

const emit = defineEmits(['manage'])
</script>

<template>
  <section :class="sectionClass">
    <div class="tl-course-info">
      <BookOpen :size="18" aria-hidden="true" />
      <div v-if="course?.id">
        <b>{{ course.code }} · {{ course.title }}</b>
        <small>{{ course.term }} · {{ course.section }} · {{ course.students }} students</small>
      </div>
      <div v-else>
        <b>No course assigned yet</b>
        <small>Courses are assigned to your instructor account by an administrator.</small>
      </div>
    </div>
    <button v-if="course?.id && showManage" type="button" class="tl-link-btn" @click="emit('manage')">
      Manage course <ChevronDown :size="12" aria-hidden="true" />
    </button>
  </section>
</template>
