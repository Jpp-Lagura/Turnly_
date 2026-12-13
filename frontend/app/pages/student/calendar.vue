<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAssignmentsStore } from '~/stores/students-assignments'

definePageMeta({ middleware: 'auth', role: 'student' })

const assignmentsStore = useAssignmentsStore()
await assignmentsStore.load()

const { rows, semester } = storeToRefs(assignmentsStore)
const today = startOfDay(new Date())
const todayKey = dateKey(today)
const cursor = ref(new Date(today.getFullYear(), today.getMonth(), 1))
const selectedDate = ref(today)
const view = ref('month')

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date, amount) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function statusFor(assignment) {
  if (['submitted', 'graded', 'late', 'needs-revision'].includes(assignment.status)) {
    return assignment.status
  }

  const timeUntilDue = new Date(assignment.dueDate).getTime() - today.getTime()
  if (timeUntilDue < 0) return 'overdue'
  if (timeUntilDue <= 86_400_000) return 'due-soon'
  return 'pending'
}

const courseOptions = computed(() => {
  const courses = new Map()
  for (const assignment of rows.value) {
    if (!courses.has(assignment.courseCode)) {
      courses.set(assignment.courseCode, {
        code: assignment.courseCode,
        name: assignment.courseName || assignment.courseCode,
      })
    }
  }
  return [...courses.values()].sort((a, b) => a.code.localeCompare(b.code))
})

const selectedCourseCodes = ref(courseOptions.value.map(course => course.code))
const allCoursesSelected = computed(() =>
  courseOptions.value.length > 0 &&
  selectedCourseCodes.value.length === courseOptions.value.length
)

const calendarAssignments = computed(() =>
  rows.value
    .filter(assignment => selectedCourseCodes.value.includes(assignment.courseCode))
    .map(assignment => ({
      ...assignment,
      due: new Date(assignment.dueDate),
      calendarStatus: statusFor(assignment),
    }))
)

const calendarCells = computed(() => {
  if (view.value === 'agenda') return []

  let firstDay
  let cellCount
  if (view.value === 'week') {
    firstDay = new Date(selectedDate.value)
    firstDay.setDate(firstDay.getDate() - firstDay.getDay())
    cellCount = 7
  } else {
    firstDay = new Date(cursor.value.getFullYear(), cursor.value.getMonth(), 1)
    const offset = firstDay.getDay()
    const daysInMonth = new Date(
      cursor.value.getFullYear(),
      cursor.value.getMonth() + 1,
      0
    ).getDate()
    firstDay.setDate(firstDay.getDate() - offset)
    cellCount = Math.ceil((offset + daysInMonth) / 7) * 7
  }

  return Array.from({ length: cellCount }, (_, index) => {
    const date = addDays(firstDay, index)
    const key = dateKey(date)
    return {
      date,
      key,
      isCurrentMonth: date.getMonth() === cursor.value.getMonth(),
      isToday: key === todayKey,
      isSelected: key === dateKey(selectedDate.value),
      assignments: calendarAssignments.value.filter(
        assignment => dateKey(assignment.due) === key
      ),
    }
  })
})

const calendarHeading = computed(() => {
  if (view.value === 'week') {
    const start = new Date(selectedDate.value)
    start.setDate(start.getDate() - start.getDay())
    const end = addDays(start, 6)
    const startLabel = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const endLabel = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `${startLabel} – ${endLabel}`
  }
  return cursor.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
})

const selectedDateLabel = computed(() => {
  const label = selectedDate.value.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  return dateKey(selectedDate.value) === todayKey ? `${label} · Today` : label
})

const upcomingAssignments = computed(() =>
  calendarAssignments.value
    .filter(assignment => assignment.due >= startOfDay(selectedDate.value))
    .sort((a, b) => a.due - b.due)
    .slice(0, 4)
)

const agendaAssignments = computed(() =>
  calendarAssignments.value
    .filter(assignment =>
      assignment.due.getFullYear() === cursor.value.getFullYear() &&
      assignment.due.getMonth() === cursor.value.getMonth()
    )
    .sort((a, b) => a.due - b.due)
)

const overdueAssignments = computed(() =>
  calendarAssignments.value
    .filter(assignment => assignment.calendarStatus === 'overdue')
    .sort((a, b) => a.due - b.due)
)

function toggleCourse(code) {
  selectedCourseCodes.value = selectedCourseCodes.value.includes(code)
    ? selectedCourseCodes.value.filter(selected => selected !== code)
    : [...selectedCourseCodes.value, code]
}

function toggleAllCourses() {
  selectedCourseCodes.value = allCoursesSelected.value
    ? []
    : courseOptions.value.map(course => course.code)
}

function selectDate(date) {
  selectedDate.value = startOfDay(date)
  if (view.value === 'month' && date.getMonth() !== cursor.value.getMonth()) {
    cursor.value = new Date(date.getFullYear(), date.getMonth(), 1)
  }
}

function shiftCalendar(amount) {
  if (view.value === 'week') {
    selectedDate.value = addDays(selectedDate.value, amount * 7)
    cursor.value = new Date(selectedDate.value.getFullYear(), selectedDate.value.getMonth(), 1)
    return
  }
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + amount, 1)
}

function goToToday() {
  selectedDate.value = today
  cursor.value = new Date(today.getFullYear(), today.getMonth(), 1)
}

function statusLabel(status) {
  return {
    pending: 'Pending',
    'due-soon': 'Due Soon',
    overdue: 'Overdue',
    submitted: 'Submitted',
    'needs-revision': 'Needs Revision',
    late: 'Late',
    graded: 'Graded',
  }[status] ?? status
}

function dueLabel(date) {
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })} ET`
}

function daysOverdue(assignment) {
  return Math.max(1, Math.floor((today - startOfDay(assignment.due)) / 86_400_000))
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
</script>

<template>
  <div class="student-calendar">
    <header class="calendar-header">
      <div>
        <h1>Calendar</h1>
        <p>Plan your month and keep every course deadline in view.</p>
      </div>
      <div class="calendar-header-side">
        <label class="semester-picker">
          <span>Semester</span>
          <select :value="semester" aria-label="Semester">
            <option :value="semester">{{ semester }}</option>
          </select>
        </label>
        <span class="calendar-timezone"><span aria-hidden="true">◷</span> All deadlines · 11:59 PM local time</span>
      </div>
    </header>

    <div class="calendar-views" role="tablist" aria-label="Calendar view">
      <button
        v-for="mode in ['month', 'week', 'agenda']"
        :key="mode"
        type="button"
        role="tab"
        :aria-selected="view === mode"
        :class="{ 'is-active': view === mode }"
        @click="view = mode"
      >
        {{ mode.charAt(0).toUpperCase() + mode.slice(1) }}
      </button>
    </div>

    <div class="calendar-layout">
      <section class="calendar-panel">
        <div class="calendar-panel-head">
          <h2>{{ calendarHeading }}</h2>
          <div class="calendar-navigation">
            <button type="button" class="today-button" @click="goToToday">Today</button>
            <button type="button" aria-label="Previous period" @click="shiftCalendar(-1)">‹</button>
            <button type="button" aria-label="Next period" @click="shiftCalendar(1)">›</button>
          </div>
        </div>

        <div
          v-if="view !== 'agenda'"
          class="calendar-grid"
          :class="{ 'calendar-grid-week': view === 'week' }"
        >
          <div v-for="day in weekdays" :key="day" class="calendar-weekday">{{ day }}</div>
          <button
            v-for="cell in calendarCells"
            :key="cell.key"
            type="button"
            class="calendar-day"
            :class="{
              'is-outside': view === 'month' && !cell.isCurrentMonth,
              'is-today': cell.isToday,
              'is-selected': cell.isSelected,
            }"
            :aria-label="`${cell.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, ${cell.assignments.length} deadlines`"
            @click="selectDate(cell.date)"
          >
            <span class="calendar-day-number">{{ cell.date.getDate() }}</span>
            <span
              v-for="assignment in cell.assignments.slice(0, 2)"
              :key="assignment.id"
              class="calendar-event"
              :class="`event-${assignment.calendarStatus}`"
              :title="`${assignment.title} · ${assignment.courseCode}`"
            >
              <strong>{{ assignment.title }}</strong>
              <small>{{ assignment.courseCode }}</small>
            </span>
            <span v-if="cell.assignments.length > 2" class="calendar-more">
              +{{ cell.assignments.length - 2 }} more
            </span>
          </button>
        </div>

        <div v-else class="calendar-agenda">
          <article v-for="assignment in agendaAssignments" :key="assignment.id" class="agenda-item">
            <div class="agenda-date">
              <strong>{{ assignment.due.getDate() }}</strong>
              <span>{{ assignment.due.toLocaleDateString('en-US', { weekday: 'short', month: 'short' }) }}</span>
            </div>
            <div class="agenda-details">
              <strong>{{ assignment.title }}</strong>
              <span>{{ assignment.courseCode }} · {{ dueLabel(assignment.due) }}</span>
            </div>
            <span class="status-pill" :class="`status-${assignment.calendarStatus}`">
              {{ statusLabel(assignment.calendarStatus) }}
            </span>
          </article>
          <p v-if="!agendaAssignments.length" class="calendar-empty">
            No deadlines for the selected courses this month.
          </p>
        </div>

        <div class="calendar-legend">
          <span><i class="legend-dot dot-pending" /> Pending / due soon</span>
          <span><i class="legend-dot dot-submitted" /> Submitted / graded</span>
          <span><i class="legend-dot dot-overdue" /> Overdue</span>
        </div>
      </section>

      <aside class="calendar-aside">
        <section class="aside-card course-filter">
          <div class="aside-card-heading">
            <h2>My courses</h2>
            <button type="button" @click="toggleAllCourses">
              {{ allCoursesSelected ? 'Clear all' : 'Select all' }}
            </button>
          </div>
          <label v-for="course in courseOptions" :key="course.code" class="course-option">
            <input
              type="checkbox"
              :checked="selectedCourseCodes.includes(course.code)"
              @change="toggleCourse(course.code)"
            >
            <span><strong>{{ course.code }}</strong> · {{ course.name }}</span>
          </label>
          <p v-if="!courseOptions.length" class="calendar-empty">
            You have no enrolled courses yet.
          </p>
        </section>

        <section class="aside-card upcoming-card">
          <div class="aside-card-heading">
            <div>
              <h2>Upcoming deadlines</h2>
              <p>{{ selectedDateLabel }}</p>
            </div>
          </div>
          <article v-for="assignment in upcomingAssignments" :key="assignment.id" class="deadline-card">
            <span class="status-pill" :class="`status-${assignment.calendarStatus}`">
              {{ statusLabel(assignment.calendarStatus) }}
            </span>
            <h3>{{ assignment.title }}</h3>
            <p class="deadline-course">{{ assignment.courseCode }} · {{ assignment.courseName }}</p>
            <p class="deadline-date">{{ dueLabel(assignment.due) }}</p>
            <NuxtLink to="/student/assignments" class="deadline-action">
              {{ ['submitted', 'graded'].includes(assignment.calendarStatus) ? 'View submission' : 'Submit assignment' }}
            </NuxtLink>
          </article>
          <p v-if="!upcomingAssignments.length" class="calendar-empty">
            No upcoming deadlines for this date and course selection.
          </p>
        </section>
      </aside>
    </div>

    <section v-if="overdueAssignments.length" class="overdue-banner">
      <span class="overdue-icon" aria-hidden="true">!</span>
      <div>
        <strong>{{ overdueAssignments[0].title }} is {{ daysOverdue(overdueAssignments[0]) }} days overdue</strong>
        <p>
          {{ overdueAssignments[0].courseCode }} · Due
          {{ dueLabel(overdueAssignments[0].due) }} · {{ overdueAssignments[0].points }} points
        </p>
      </div>
      <NuxtLink to="/student/assignments">Submit now</NuxtLink>
    </section>

    <footer class="calendar-footer">
      Turnly · {{ semester }} · All times shown in local workspace time
    </footer>
  </div>
</template>

<style src="~/assets/css/student-calendar.css"></style>
