<script setup>
import { storeToRefs } from 'pinia'
import { useGradesStore } from '~/stores/students-grades'

definePageMeta({ middleware: 'auth', role: 'student' })

const store = useGradesStore()
await store.load()
const { semester } = storeToRefs(store)
</script>

<template>
  <div class="gr">
    <!-- Header -->
    <header class="gr-head">
      <div class="gr-head-main">
        <div>
          <h1 class="gr-title">Grades</h1>
          <p class="gr-sub">See your progress, celebrate your strengths, and learn from feedback.</p>
        </div>
        <p v-if="store.updatedLabel" class="gr-updated">Updated {{ store.updatedLabel }}</p>
      </div>

      <div class="gr-head-side">
        <div class="gr-semester">
          <label for="gr-semester">Semester</label>
          <div class="gr-select">
            <select id="gr-semester" v-model="semester">
              <option v-for="s in store.semesters" :key="s" :value="s">{{ s }}</option>
            </select>
            <svg class="gr-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </div>
        </div>
        <button type="button" class="gr-download" @click="store.downloadReport">Download Grade Report</button>
      </div>
    </header>

    <!-- Stat cards -->
    <section class="gr-stats">
      <article v-for="c in store.cards" :key="c.label" class="gr-stat">
        <div class="gr-stat-top">
          <span>{{ c.label }}</span>
          <span class="gr-stat-icon">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11v5c3 2.5 9 2.5 12 0v-5" />
            </svg>
          </span>
        </div>
        <strong class="gr-stat-value">{{ c.value }}</strong>
        <small class="gr-stat-note">{{ c.note }}</small>
      </article>
    </section>

    <!-- Grades by course -->
    <StudentGradesCourseTable
      :course-rows="store.courseRows"
      :course-count-label="store.courseCountLabel"
      :footnote="store.footnote"
    />

    <!-- Trends + feedback -->
    <div class="gr-split">
      <StudentGradesTrendsCard
        :trend="store.trend"
        :subtitle="store.trendSubtitle"
      />
      <StudentGradesFeedbackCard :items="store.recentFeedback" />
    </div>

    <footer class="gr-foot">Turnly · {{ store.semester }} · All times shown in local workspace time</footer>
  </div>
</template>

<style src="~/assets/css/student-grades.css"></style>
