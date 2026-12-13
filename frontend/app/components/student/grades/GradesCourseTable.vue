<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  courseRows: { type: Array, required: true },
  courseCountLabel: { type: String, required: true },
  footnote: { type: String, required: true }
})

const rows = ref(null)
const isVisible = ref(false)
let observer

onMounted(() => {
  if (!rows.value) return
  if (!('IntersectionObserver' in window)) {
    isVisible.value = true
    return
  }

  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      isVisible.value = true
      observer.disconnect()
    }
  }, { threshold: 0.2 })

  observer.observe(rows.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="gr-card">
    <div class="gr-card-head">
      <h2>Grades by course</h2>
      <span class="gr-muted">{{ courseCountLabel }}</span>
    </div>

    <div class="gr-scroll">
      <div class="gr-table">
        <div class="gr-thead">
          <span>Course</span>
          <span>Assignments Graded</span>
          <span>Average Score</span>
          <span>Letter Grade</span>
          <span>Score progress</span>
        </div>

        <ul ref="rows" class="gr-rows" :class="{ 'is-visible': isVisible }">
          <li v-for="(r, index) in courseRows" :key="r.code" class="gr-row">
            <div class="gr-course">
              <strong>{{ r.name }}</strong>
              <small>{{ r.code }}</small>
            </div>
            <span class="gr-cell">{{ r.gradedCount }} of {{ r.total }}</span>
            <span class="gr-cell gr-avg">{{ r.avg === null ? 'Not graded yet' : `${r.avg}%` }}</span>
            <span class="gr-cell gr-letter">{{ r.letter ?? '—' }}</span>
            <div class="gr-track" role="progressbar" :aria-valuenow="r.avg ?? 0" aria-valuemin="0" aria-valuemax="100">
              <i
                class="gr-fill"
                :style="{ width: `${r.avg ?? 0}%`, animationDelay: `${index * 80}ms` }"
              />
            </div>
          </li>
          <li v-if="!courseRows.length" class="gr-empty">No courses for this semester.</li>
        </ul>
      </div>
    </div>

    <p class="gr-footnote">{{ footnote }}</p>
  </section>
</template>
