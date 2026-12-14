<script setup>
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { BookOpen, ShieldCheck, UserPlus } from 'lucide-vue-next'
import { useInstructorCoursesStore } from '@/stores/instructor-courses'
import '@/assets/css/instructor-dashboard.css'
import '@/assets/css/instructor-courses.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorCoursesStore()
await store.load(true)
const {
  search, tab, visibleCourses, activeCourses, archivedCourses, selectedCourseId, selectedCourse,
  rosterRows, courseStudents, awaiting, dueSoon, stats, modal, modalStudent, modalCourse, modalAssignment, toast
} = storeToRefs(store)

const status = {
  'needs-review': ['Needs review', 'tl-pill-amber'],
  reviewed: ['Reviewed', 'tl-pill-green'],
  'not-submitted': ['Not submitted', 'tl-pill-dark']
}
const footer = 'Turnly · Fall 2026 · All times shown in local workspace time'

const rosterPanelRef = ref(null)

function handleSelectCourse(courseId) {
  store.selectCourse(courseId)
  if (import.meta.client && window.innerWidth <= 1000) {
    rosterPanelRef.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }
}

function handleStatSelect(stat) {
  if (!stat) return
  if (stat.id === 'active') {
    store.setTab('active')
    if (activeCourses.value.length) {
      handleSelectCourse(selectedCourseId.value ?? activeCourses.value[0].id)
    }
  } else if (stat.id === 'enrolled') {
    if (selectedCourse.value) store.openRosterForCourse(selectedCourse.value.id)
  } else if (stat.id === 'published') {
    void navigateTo('/instructor/assignments')
  } else if (stat.id === 'review') {
    void navigateTo('/instructor/submissions')
  }
}

useEscapeKey(() => store.closeModal())
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>My Courses</h1>
        <p>View the courses assigned to you by administration and manage your student rosters.</p>
      </div>
      <span class="tl-pill tl-pill-green" title="Only administrators can create and assign courses to instructors">
        <ShieldCheck :size="13" aria-hidden="true" />
        Assigned by Admin
      </span>
    </section>

    <InstructorStatsGrid :stats="stats" :interactive="true" @select="handleStatSelect" />

    <nav class="tl-tabs" aria-label="Course status">
      <button type="button" :class="{ 'tl-on': tab === 'active' }" :aria-pressed="tab === 'active'" @click="store.setTab('active')">
        Active courses ({{ activeCourses.length }})
      </button>
      <button type="button" :class="{ 'tl-on': tab === 'archived' }" :aria-pressed="tab === 'archived'" @click="store.setTab('archived')">
        Archived courses ({{ archivedCourses.length }})
      </button>
    </nav>

    <div class="tl-layout">
      <!-- left: courses -->
      <div class="tl-col">
        <article
          v-for="c in visibleCourses"
          :key="c.id"
          class="tl-card tl-side tl-course"
          :class="{ 'tl-selected': String(c.id) === String(selectedCourseId) }"
          role="button"
          tabindex="0"
          :aria-pressed="String(c.id) === String(selectedCourseId)"
          @click="handleSelectCourse(c.id)"
          @keydown.enter.self="handleSelectCourse(c.id)"
          @keydown.space.prevent.self="handleSelectCourse(c.id)"
        >
          <div class="tl-course-card-top">
            <span class="tl-course-icon"><BookOpen :size="14" /></span>
            <span
              v-if="String(c.id) === String(selectedCourseId)"
              class="tl-pill tl-pill-green"
            >
              <span class="tl-dot" /> Active selection
            </span>
          </div>
          <h3>{{ c.title }}</h3>
          <p class="tl-meta">{{ c.code }} · {{ c.term }} · {{ c.section }}</p>
          <p class="tl-teal">{{ c.students }} student{{ c.students === 1 ? '' : 's' }} · {{ c.publishedAssignments }} published assignment{{ c.publishedAssignments === 1 ? '' : 's' }}</p>
          <div class="tl-course-card-actions">
            <button
              v-if="!c.archived"
              class="tl-btn tl-btn-dark tl-btn-sm"
              type="button"
              @click.stop="store.openRosterForCourse(c.id)"
            >
              <UserPlus :size="13" aria-hidden="true" />
              Assign students
            </button>
            <button class="tl-link" type="button" @click.stop="handleSelectCourse(c.id)">
              View roster
            </button>
            <button class="tl-link" type="button" @click.stop="store.openModal('manage-course', c.id)">
              Course details →
            </button>
          </div>
        </article>
        <p v-if="!visibleCourses.length" class="tl-card tl-side tl-empty">
          {{
            tab === 'active'
              ? 'No active courses are assigned to your account yet. Contact your administrator to have courses assigned to you.'
              : 'No archived courses.'
          }}
        </p>

        <article v-if="dueSoon && selectedCourse" class="tl-card tl-side">
          <span class="tl-pill tl-pill-amber"><span class="tl-dot" /> Due Soon</span>
          <h3 class="tl-gap">{{ dueSoon.title }}</h3>
          <p class="tl-meta">{{ selectedCourse.code }} · {{ dueSoon.submitted }} / {{ dueSoon.total }} submitted</p>
          <p class="tl-meta">{{ dueSoon.due }}</p>
          <button type="button" class="tl-btn tl-btn-dark tl-btn-block" @click="store.openModal('assignment', dueSoon.id)">View Assignment</button>
        </article>

        <article v-if="selectedCourse" class="tl-card tl-side">
          <h3>Course access</h3>
          <p class="tl-meta tl-gap">Enrollment code</p>
          <button type="button" class="tl-code" title="Copy enrollment code" @click="store.copyCode()">{{ selectedCourse.enrollmentCode }}</button>
          <p class="tl-meta">Share with students joining {{ selectedCourse.section }}.</p>
        </article>
      </div>

      <!-- right: roster -->
      <div ref="rosterPanelRef" class="tl-roster-slot">
        <InstructorCoursesRosterCard
          v-model:search="search"
          :selected-course="selectedCourse"
          :awaiting="awaiting"
          :roster-rows="rosterRows"
          :status-map="status"
          @open-modal="(type, id) => store.openModal(type, id)"
        />
      </div>
    </div>

    <footer class="tl-footer">{{ footer }}</footer>

    <InstructorCoursesModals
      :modal="modal"
      :selected-course="selectedCourse"
      :modal-course="modalCourse"
      :modal-assignment="modalAssignment"
      :modal-student="modalStudent"
      :course-students="courseStudents"
      :status-map="status"
      :store="store"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
