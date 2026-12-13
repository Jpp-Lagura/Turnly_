<script setup>
import { storeToRefs } from 'pinia'
import { useInstructorCalendarStore } from '@/stores/instructor-calendar'
import '@/assets/css/instructor-dashboard.css'
import '@/assets/css/instructor-calendar.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorCalendarStore()
await store.load()

const {
  course,
  courseOptions,
  headingLabel,
  view,
  viewMenuOpen,
  calendarCells,
  selectedDateKey,
  selectedDayMeta,
  selectedDayItems,
  toReviewCount,
  spotlightItem,
  earlierThisMonth,
  timezoneLabel,
  footer,
  modal,
  saving,
  toast
} = storeToRefs(store)

function handleOpenItem(item) {
  if (!item) return
  if (item.kind === 'assignment') {
    store.openModal('assignment-detail', item)
  } else {
    store.openModal('event-detail', item)
  }
}

useEscapeKey(() => {
  store.closeModal()
  store.viewMenuOpen = false
})
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>Calendar</h1>
        <p>Assignment deadlines and your teaching schedule, in one place.</p>
      </div>
      <button type="button" class="tl-btn tl-btn-dark" @click="store.openModal('create-event')">
        Add event
      </button>
    </section>

    <InstructorCourseBanner :course="course" @manage="store.openModal('course')" />

    <div class="tl-cal-layout">
      <InstructorCalendarGridCard
        :heading-label="headingLabel"
        :view="view"
        :view-menu-open="viewMenuOpen"
        :calendar-cells="calendarCells"
        :timezone-label="timezoneLabel"
        @prev="store.prevPeriod()"
        @next="store.nextPeriod()"
        @today="store.goToday()"
        @select-date="store.selectDate"
        @select-item="handleOpenItem"
        @set-view="store.setView"
        @toggle-view-menu="store.viewMenuOpen = !store.viewMenuOpen"
        @close-view-menu="store.viewMenuOpen = false"
      />

      <InstructorCalendarSideCards
        :selected-day-meta="selectedDayMeta"
        :selected-day-items="selectedDayItems"
        :to-review-count="toReviewCount"
        :spotlight-item="spotlightItem"
        :earlier-this-month="earlierThisMonth"
        @open-item="handleOpenItem"
      />
    </div>

    <footer class="tl-footer">{{ footer }}</footer>

    <InstructorCalendarModals
      :modal="modal"
      :course="course"
      :course-options="courseOptions"
      :selected-date-key="selectedDateKey"
      :saving="saving"
      @close="store.closeModal()"
      @create-event="store.createEvent"
      @update-event="store.updateEvent"
      @delete-event="store.deleteEvent"
      @open-edit="(item) => store.openModal('edit-event', item)"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
