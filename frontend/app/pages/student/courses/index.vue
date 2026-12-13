<script setup>
definePageMeta({ middleware: 'auth', role: 'student' })

const courses = useCoursesStore()
await courses.load()
const { semester, search, filter, enrolled, inProgress, completed, filters, visible } =
  storeToRefs(courses)

// true when the student has no courses at all (not just no search results)
const isEmpty = computed(() => enrolled.value.length === 0)

const summary = computed(() =>
  `${enrolled.value.length} enrolled course${enrolled.value.length === 1 ? '' : 's'} · ${inProgress.value.length} in progress · ${completed.value.length} completed`
)

const viewCourse = (course) => navigateTo(`/student/courses/${course.id}`)
const browseCatalog = () => navigateTo('/student/catalog')
const contactAdvisor = () => navigateTo('mailto:advisor@turnly.com', { external: true })
</script>

<template>
  <div class="courses-root">
    <CommonPageHeader />

    <div class="page">
      <!-- Summary banner (hidden when empty) -->
      <div v-if="!isEmpty" class="summary">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
        </svg>
        <span>{{ summary }}</span>
      </div>

      <!-- Search + pills (always visible, counts show 0) -->
      <section class="search-row">
        <div class="search">
          <label for="search">Search courses</label>
          <input id="search" v-model="search" type="text" placeholder="Search by course name or code..." />
        </div>
        <div class="pills" role="group" aria-label="Filter courses by progress">
          <button
            v-for="f in filters"
            :key="f.key"
            type="button"
            class="pill"
            :class="{ 'pill--active': filter === f.key }"
            :aria-pressed="filter === f.key"
            @click="filter = f.key"
          >{{ f.label }} · {{ f.count }}</button>
        </div>
      </section>

      <!-- EMPTY STATE -->
      <StudentCoursesEmptyState
        v-if="isEmpty"
        @browse="browseCatalog"
        @contact="contactAdvisor"
      />

      <!-- COURSES -->
      <template v-else>
        <div class="section-head">
          <h2>Enrolled courses</h2>
          <span>{{ semester }}</span>
        </div>

        <section class="grid">
          <StudentCoursesCard
            v-for="c in visible"
            :key="c.id"
            :course="c"
            @view="viewCourse"
          />

          <p v-if="!visible.length" class="empty">No courses match your search.</p>
        </section>

        <section class="help">
          <div>
            <strong>Missing a course?</strong>
            <p>New enrollments can take up to 24 hours to appear. Your academic advisor can help.</p>
          </div>
          <button class="btn btn--inline" type="button" @click="contactAdvisor">Contact advisor</button>
        </section>
      </template>

      <footer class="foot">Turnly · {{ semester }} · All times shown in local workspace time</footer>
    </div>
  </div>
</template>

<style src="~/assets/css/student-courses.css"></style>

<style scoped>
.empty {
  grid-column: 1 / -1;
  text-align: center;
  color: var(--color-text-muted, #64748b);
  font-size: 13.5px;
  padding: 24px 0;
}
</style>
