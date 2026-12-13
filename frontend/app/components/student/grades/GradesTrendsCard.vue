<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  trend: { type: Array, required: true },
  subtitle: { type: String, required: true }
})

const ticks = [100, 75, 50, 25, 0]
const chart = ref(null)
const isVisible = ref(false)
let observer

onMounted(() => {
  if (!chart.value) return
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

  observer.observe(chart.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="gr-card gr-trends">
    <div class="gr-pad">
      <h2 class="gr-h2">Score trends</h2>
      <p class="gr-muted">{{ subtitle }}</p>
    </div>

    <template v-if="trend.length">
      <div ref="chart" class="gr-chart" :class="{ 'is-visible': isVisible }">
        <div class="gr-y" aria-hidden="true">
          <span v-for="t in ticks" :key="t">{{ t }}</span>
        </div>

        <div class="gr-plot">
          <div class="gr-grid" aria-hidden="true"><i v-for="t in ticks" :key="t" /></div>
          <div class="gr-cols">
            <div v-for="(t, index) in trend" :key="t.id" class="gr-col">
              <div class="gr-bar-area">
                <div
                  class="gr-bar"
                  :style="{ height: `${t.pct}%`, animationDelay: `${index * 80}ms` }"
                >
                  <span class="gr-bar-val">{{ t.pct }}</span>
                </div>
              </div>
              <span class="gr-bar-x">{{ t.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <ul class="gr-list">
        <li v-for="t in trend" :key="t.id">
          <span class="gr-list-date">{{ t.label }}</span>
          <span class="gr-list-title">{{ t.title }} · {{ t.courseCode }}</span>
          <strong>{{ t.score }}/{{ t.points }}</strong>
        </li>
      </ul>
    </template>
    <p v-else class="gr-empty">No graded assignments yet.</p>
  </section>
</template>
