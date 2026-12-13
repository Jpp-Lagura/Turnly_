<script setup>
defineProps({
  course: { type: Object, required: true }
})

const emit = defineEmits(['view'])

const ICONS = {
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/>',
  pen: '<path d="M17 3l4 4L8 20l-5 1 1-5z"/>'
}

const iconOf = (key) => ICONS[key] ?? ICONS.layout
const pendingText = (n) => `${n} pending assignment${n === 1 ? '' : 's'}`
</script>

<template>
  <article class="card" :class="`card--${course.theme}`">
    <div class="card__top">
      <div class="card__id">
        <span class="icon-box">
          <svg
            width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="1.8"
            stroke-linecap="round" stroke-linejoin="round"
            v-html="iconOf(course.icon)"
          ></svg>
        </span>
        <strong>{{ course.code }}</strong>
      </div>
      <span class="status">{{ course.status === 'completed' ? 'Completed' : 'In progress' }}</span>
    </div>

    <div class="card__body">
      <h3>{{ course.name }}</h3>
      <p class="prof">{{ course.instructor }}</p>
      <p v-if="course.description" class="card__desc">{{ course.description }}</p>
      <p class="pending" :class="{ 'pending--zero': course.pendingCount === 0 }">
        {{ pendingText(course.pendingCount) }}
      </p>
      <div class="progress-label">
        <span>Learning progress</span><strong>{{ course.progress }}%</strong>
      </div>
      <div class="bar"><div class="bar__fill" :style="{ width: course.progress + '%' }"></div></div>
      <button class="btn" type="button" @click="emit('view', course)">View Course</button>
    </div>
  </article>
</template>
