import { defineStore } from 'pinia'
import {
  fetchTables,
  filterInstructorCourses,
  formatCourseBanner,
  pickInstructorCourse,
  toInstructorSubmissionStatus,
} from '~/utils/db'

const EVENTS_KEY = 'turnly:instructor-calendar-events'

const DEFAULT_EVENTS = [
  {
    id: 'ev-1',
    title: 'Office hours',
    date: '2026-11-30',
    time: '14:00',
    type: 'office-hours',
    courseCode: 'CS 201',
    notes: 'Drop-in Q&A for Database Systems Section A.',
  },
  {
    id: 'ev-2',
    title: 'Lab review session',
    date: '2026-12-02',
    time: '10:30',
    type: 'event',
    courseCode: 'CS 201',
    notes: 'Walkthrough of indexing and query optimization.',
  },
  {
    id: 'ev-3',
    title: 'Gradebook sync reminder',
    date: '2026-12-04',
    time: '17:00',
    type: 'reminder',
    courseCode: 'CS 201',
    notes: 'Publish remaining feedback before weekend.',
  },
]

function loadLocalEvents() {
  if (!import.meta.client) return [...DEFAULT_EVENTS]
  try {
    const raw = localStorage.getItem(EVENTS_KEY)
    if (!raw) {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(DEFAULT_EVENTS))
      return [...DEFAULT_EVENTS]
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : [...DEFAULT_EVENTS]
  } catch {
    return [...DEFAULT_EVENTS]
  }
}

function saveLocalEvents(list) {
  if (!import.meta.client) return
  try {
    localStorage.setItem(EVENTS_KEY, JSON.stringify(list))
  } catch {}
}

function pad(n) {
  return String(n).padStart(2, '0')
}

export function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseLocalDateTime(value) {
  if (!value) return null
  const [datePart, timePart = '00:00'] = String(value).split('T')
  const [y, m, d] = datePart.split('-').map(Number)
  const [hh = 0, mm = 0] = timePart.split(':').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d, hh, mm, 0, 0)
}

export function formatTime24(timeStr) {
  if (!timeStr) return ''
  const [hh = 0, mm = 0] = String(timeStr).split(':').map(Number)
  const d = new Date(2000, 0, 1, hh, mm)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export const EVENT_TYPES = [
  { value: 'event', label: 'Class / Teaching Event' },
  { value: 'office-hours', label: 'Office Hours' },
  { value: 'reminder', label: 'Grading Reminder' }
]

export const useInstructorCalendarStore = defineStore('instructor-calendar', {
  state: () => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    return {
      loaded: false,
      todayKey: toDateKey(today),
      cursorYear: today.getFullYear(),
      cursorMonth: today.getMonth(),
      selectedDateKey: toDateKey(today),
      view: 'month',
      viewMenuOpen: false,
      timezoneLabel: 'Local Time',
      footer: 'Turnly · Fall 2026 · All times shown in local workspace time',
      course: { id: null, code: '', title: '', term: '', section: '', students: 0 },
      courses: [],
      assignments: [],
      submissions: [],
      events: [],
      modal: null,
      saving: false,
      toast: ''
    }
  },

  getters: {
    toReviewCount(state) {
      return state.submissions.filter((s) => s.status === 'needs-review').length
    },

    courseOptions(state) {
      const list = state.courses.filter((c) => !c.archived)
      if (list.length) return list
      return state.course?.code ? [state.course] : []
    },

    calendarItems(state) {
      const assignItems = state.assignments
        .filter((a) => a.status !== 'draft' && a.dueAt)
        .map((a) => {
          const dt = parseLocalDateTime(a.dueAt)
          if (!dt) return null
          const key = toDateKey(dt)
          const timePart = String(a.dueAt).split('T')[1]?.slice(0, 5) || '23:59'
          const needReview = state.submissions.filter(
            (s) => String(s.assignmentId) === String(a.id) && s.status === 'needs-review'
          ).length
          const completed = a.total > 0 && a.graded >= a.total
          return {
            id: `assign-${a.id}`,
            rawId: a.id,
            kind: 'assignment',
            title: a.title,
            dateKey: key,
            dateObj: dt,
            time: timePart,
            timeLabel: formatTime24(timePart),
            courseCode: a.courseCode || state.course.code || 'CS 201',
            section: state.course.section || 'Section A',
            points: a.points,
            description: a.description,
            submitted: a.submitted,
            total: a.total,
            graded: a.graded,
            needReview,
            completed,
            tone: completed ? 'green' : 'soft'
          }
        })
        .filter(Boolean)

      const eventItems = state.events
        .map((ev) => {
          const dt = parseLocalDateTime(`${ev.date}T${ev.time || '09:00'}`)
          if (!dt) return null
          return {
            id: `event-${ev.id}`,
            rawId: ev.id,
            kind: 'event',
            title: ev.title,
            dateKey: ev.date,
            dateObj: dt,
            time: ev.time || '09:00',
            timeLabel: formatTime24(ev.time || '09:00'),
            type: ev.type || 'event',
            courseCode: ev.courseCode || state.course.code || 'CS 201',
            section: state.course.section || 'Section A',
            notes: ev.notes || '',
            completed: false,
            tone: ev.type === 'reminder' ? 'amber' : ev.type === 'office-hours' ? 'soft' : 'green'
          }
        })
        .filter(Boolean)

      return [...assignItems, ...eventItems].sort(
        (a, b) => a.dateObj.getTime() - b.dateObj.getTime()
      )
    },

    headingLabel(state) {
      if (state.view === 'week') {
        const sel = parseLocalDateTime(state.selectedDateKey) || new Date()
        const monOffset = (sel.getDay() + 6) % 7
        const start = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - monOffset)
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
        const sLbl = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        const eLbl = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        return `${sLbl} – ${eLbl}`
      }
      return new Date(state.cursorYear, state.cursorMonth, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
      })
    },

    calendarCells(state) {
      const itemsByDay = new Map()
      for (const item of this.calendarItems) {
        if (!itemsByDay.has(item.dateKey)) itemsByDay.set(item.dateKey, [])
        itemsByDay.get(item.dateKey).push(item)
      }

      if (state.view === 'week') {
        const sel = parseLocalDateTime(state.selectedDateKey) || new Date()
        const monOffset = (sel.getDay() + 6) % 7
        const start = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - monOffset)
        return Array.from({ length: 7 }, (_, i) => {
          const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
          const key = toDateKey(d)
          return {
            key,
            day: d.getDate(),
            isCurrentMonth: d.getMonth() === state.cursorMonth,
            isToday: key === state.todayKey,
            isSelected: key === state.selectedDateKey,
            items: itemsByDay.get(key) ?? []
          }
        })
      }

      const firstOfMonth = new Date(state.cursorYear, state.cursorMonth, 1)
      const startOffset = (firstOfMonth.getDay() + 6) % 7
      const daysInMonth = new Date(state.cursorYear, state.cursorMonth + 1, 0).getDate()
      const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7
      const gridStart = new Date(state.cursorYear, state.cursorMonth, 1 - startOffset)

      return Array.from({ length: cellCount }, (_, i) => {
        const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
        const key = toDateKey(d)
        return {
          key,
          day: d.getDate(),
          isCurrentMonth: d.getMonth() === state.cursorMonth,
          isToday: key === state.todayKey,
          isSelected: key === state.selectedDateKey,
          items: itemsByDay.get(key) ?? []
        }
      })
    },

    selectedDayItems(state) {
      return this.calendarItems.filter((item) => item.dateKey === state.selectedDateKey)
    },

    selectedDayMeta(state) {
      const dt = parseLocalDateTime(state.selectedDateKey) || new Date()
      const isToday = state.selectedDateKey === state.todayKey
      const monthDay = dt.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
      const weekday = dt.toLocaleDateString('en-US', { weekday: 'long' })
      return {
        isToday,
        title: isToday ? `Today · ${monthDay}` : monthDay,
        subtitle: `${weekday} · ${state.timezoneLabel}`
      }
    },

    spotlightItem(state) {
      const upcomingAssignments = this.calendarItems.filter(
        (i) => i.kind === 'assignment' && !i.completed && i.dateKey >= state.todayKey
      )
      if (upcomingAssignments.length) {
        return { ...upcomingAssignments[0], badge: 'Due Soon', badgeTone: 'tl-pill-amber' }
      }

      const upcomingEvents = this.calendarItems.filter(
        (i) => i.kind === 'event' && i.dateKey >= state.todayKey
      )
      if (upcomingEvents.length) {
        return { ...upcomingEvents[0], badge: 'Upcoming', badgeTone: 'tl-pill-amber' }
      }

      const pendingAssign = this.calendarItems.find(
        (i) => i.kind === 'assignment' && !i.completed
      )
      if (pendingAssign) {
        return { ...pendingAssign, badge: 'Needs Review', badgeTone: 'tl-pill-amber' }
      }

      return null
    },

    earlierThisMonth(state) {
      const monthPrefix = `${state.cursorYear}-${pad(state.cursorMonth + 1)}-`
      return this.calendarItems
        .filter(
          (i) =>
            i.kind === 'assignment' &&
            i.dateKey.startsWith(monthPrefix) &&
            (i.completed || i.dateKey < state.todayKey)
        )
        .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime())
    }
  },

  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      const auth = useAuthStore()
      const { courses, assignments, submissions, enrollments, faculty } = await fetchTables([
        'courses',
        'assignments',
        'submissions',
        'enrollments',
        'faculty',
      ])

      const ownedCourses = filterInstructorCourses(courses, auth.user, faculty)
      const primaryCourse = pickInstructorCourse(ownedCourses, auth.user, faculty)
      const courseId = primaryCourse?.id
      const totalStudents = enrollments.filter((e) => String(e.courseId) === String(courseId)).length
      const courseAssigns = assignments.filter((a) => String(a.courseId) === String(courseId))
      const assignIds = new Set(courseAssigns.map((a) => String(a.id)))

      this.course = formatCourseBanner(primaryCourse, totalStudents)
      this.courses = ownedCourses
      this.assignments = courseAssigns.map((a) => {
        const subs = submissions.filter((s) => String(s.assignmentId) === String(a.id))
        return {
          id: a.id,
          title: a.title,
          courseCode: primaryCourse?.code || 'CS 201',
          status: 'published',
          dueAt: a.dueDate,
          points: a.maxPoints ?? 100,
          description: a.description || '',
          submitted: subs.filter((s) => toInstructorSubmissionStatus(s.status) !== 'missing').length,
          total: totalStudents,
          graded: subs.filter((s) => toInstructorSubmissionStatus(s.status) === 'graded').length,
        }
      })
      this.submissions = submissions
        .filter((s) => assignIds.has(String(s.assignmentId)))
        .map((s) => ({
          id: s.id,
          assignmentId: s.assignmentId,
          status: toInstructorSubmissionStatus(s.status),
        }))
      this.events = loadLocalEvents()
      this.loaded = true
    },

    prevPeriod() {
      if (this.view === 'week') {
        const sel = parseLocalDateTime(this.selectedDateKey) || new Date()
        const prev = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - 7)
        this.selectedDateKey = toDateKey(prev)
        this.cursorYear = prev.getFullYear()
        this.cursorMonth = prev.getMonth()
        return
      }
      if (this.cursorMonth === 0) {
        this.cursorMonth = 11
        this.cursorYear -= 1
      } else {
        this.cursorMonth -= 1
      }
    },

    nextPeriod() {
      if (this.view === 'week') {
        const sel = parseLocalDateTime(this.selectedDateKey) || new Date()
        const next = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + 7)
        this.selectedDateKey = toDateKey(next)
        this.cursorYear = next.getFullYear()
        this.cursorMonth = next.getMonth()
        return
      }
      if (this.cursorMonth === 11) {
        this.cursorMonth = 0
        this.cursorYear += 1
      } else {
        this.cursorMonth += 1
      }
    },

    goToday() {
      const dt = parseLocalDateTime(this.todayKey) || new Date()
      this.cursorYear = dt.getFullYear()
      this.cursorMonth = dt.getMonth()
      this.selectedDateKey = this.todayKey
    },

    selectDate(dateKey) {
      this.selectedDateKey = dateKey
      const dt = parseLocalDateTime(dateKey)
      if (dt) {
        this.cursorYear = dt.getFullYear()
        this.cursorMonth = dt.getMonth()
      }
    },

    setView(v) {
      this.view = v
      this.viewMenuOpen = false
    },

    openModal(type, item = null) {
      this.viewMenuOpen = false
      this.modal = { type, item }
    },

    closeModal() {
      this.modal = null
    },

    async createEvent(payload) {
      const title = String(payload.title || '').trim()
      if (!title || !payload.date) return false

      const body = {
        id: `ev-${Date.now()}`,
        title,
        date: payload.date,
        time: payload.time || '09:00',
        type: payload.type || 'event',
        courseCode: payload.courseCode || this.course.code || 'CS 201',
        notes: String(payload.notes || '').trim()
      }
      this.events.push(body)
      saveLocalEvents(this.events)
      this.selectDate(body.date)
      this.closeModal()
      this.flash(`Added "${title}" to calendar`)
      return true
    },

    async updateEvent(id, payload) {
      const title = String(payload.title || '').trim()
      if (!title || !payload.date) return false

      const patch = {
        title,
        date: payload.date,
        time: payload.time || '09:00',
        type: payload.type || 'event',
        courseCode: payload.courseCode || this.course.code || 'CS 201',
        notes: String(payload.notes || '').trim()
      }
      const idx = this.events.findIndex((e) => String(e.id) === String(id))
      if (idx !== -1) {
        this.events[idx] = { ...this.events[idx], ...patch }
      }
      saveLocalEvents(this.events)
      this.selectDate(patch.date)
      this.closeModal()
      this.flash(`Updated "${title}"`)
      return true
    },

    async deleteEvent(id) {
      this.events = this.events.filter((e) => String(e.id) !== String(id))
      saveLocalEvents(this.events)
      this.closeModal()
      this.flash('Event removed')
      return true
    },

    flash(msg) {
      this.toast = msg
      clearTimeout(this._t)
      this._t = setTimeout(() => (this.toast = ''), 2400)
    }
  }
})
