<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Edit3,
  GraduationCap,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-vue-next'
import { useFocusTrap } from '~/composables/useFocusTrap'
import { useAdminCoursesStore } from '~/stores/admin-courses'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import {
  facultyDisplayName,
  initialsOf,
  nextAutoId,
} from '~/utils/db'
import { recordTransaction } from '~/utils/transactions'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const route = useRoute()
const router = useRouter()
const { toast, showToast } = useToast(2600)

const TERMS = ['Fall 2026', 'Spring 2027', 'Summer 2027']
const THEMES = ['cs', 'it', 'design', 'stat', 'res', 'eng']

const store = useAdminCoursesStore()
const {
  loading,
  saving,
  error,
  courses: coursesRaw,
  users: usersRaw,
  faculty: facultyRaw,
  enrollments: enrollmentsRaw,
  assignments: assignmentsRaw,
} = storeToRefs(store)

const scopeTab = ref('active') // 'active' | 'archived'
const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const assignmentFilter = ref(typeof route.query.assignment === 'string' ? route.query.assignment : 'all') // 'all' | 'assigned' | 'workspace' | 'unassigned'
const instructorFilter = ref(typeof route.query.instructor === 'string' && route.query.instructor ? route.query.instructor : 'all')
const termFilter = ref('all')
const page = ref(1)
const pageSize = 10

const searchInputRef = ref(null)

// Modals
const assignModalOpen = ref(false)
const assignModalRef = ref(null)
const assignTargetCourse = ref(null)
const assignForm = reactive({
  instructorKey: '', // 'user:<userId>' | 'fac:<facultyId>' | 'none'
  section: 'A',
  schedule: '',
})

const courseModalOpen = ref(false)
const courseModalRef = ref(null)
const courseModalMode = ref('create') // 'create' | 'edit'
const editingCourseId = ref(null)
const courseFormError = ref('')
const courseForm = reactive({
  code: '',
  name: '',
  semester: 'Fall 2026',
  section: 'A',
  credits: 3,
  schedule: '',
  description: '',
  instructorKey: 'none',
})

useFocusTrap(assignModalRef, assignModalOpen, {
  onClose: closeAssignModal,
  initialFocusSelector: '#ac-assign-select-first, #ac-assign-close',
})

useFocusTrap(courseModalRef, courseModalOpen, {
  onClose: closeCourseModal,
  initialFocusSelector: '#ac-course-code',
})

async function loadAll({ manual = false } = {}) {
  const loaded = await store.load()
  if (manual && loaded) showToast('Course assignments synced')
}

function onSlashShortcut(event) {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
  const tag = document.activeElement?.tagName?.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable) return
  if (document.querySelector('[aria-modal="true"]')) return
  event.preventDefault()
  searchInputRef.value?.focus()
}

onMounted(() => {
  void loadAll()
  window.addEventListener('keydown', onSlashShortcut)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onSlashShortcut)
})

function buildEnrollmentCode(code, semester, section) {
  const cleanCode = String(code || 'COURSE').replace(/\s+/g, '').toUpperCase()
  const semMatch = String(semester || 'Fall 2026').match(/^([A-Za-z])\w*\s+\d{2}(\d{2})$/)
  const semTag = semMatch ? `${semMatch[1].toUpperCase()}${semMatch[2]}` : 'F26'
  const secLetter = (String(section || 'A').trim().replace(/^section\s+/i, '') || 'A').toUpperCase()
  return `${cleanCode}-${semTag}-${secLetter}`
}

function cleanSectionCode(val) {
  const cleaned = String(val || '').trim().replace(/^section\s+/i, '')
  return cleaned || 'A'
}

/**
 * Unified directory of assignable instructors:
 * 1. Registered workspace users with `role === 'instructor'` (primary, login-enabled)
 * 2. Legacy/catalog faculty records without a linked `userId` (secondary)
 */
const instructorDirectory = computed(() => {
  const items = []
  const linkedFacultyIds = new Set()
  const instructorUsers = usersRaw.value.filter(
    (u) => String(u.role || '').toLowerCase() === 'instructor'
  )

  for (const u of instructorUsers) {
    const emailLower = String(u.email || '').trim().toLowerCase()
    const matchedFac =
      facultyRaw.value.find((f) => f?.userId != null && String(f.userId) === String(u.id)) ||
      (emailLower
        ? facultyRaw.value.find((f) => f?.email && String(f.email).trim().toLowerCase() === emailLower)
        : null)

    if (matchedFac) linkedFacultyIds.add(String(matchedFac.id))

    const activeCourseCount = matchedFac
      ? coursesRaw.value.filter((c) => !c.archived && String(c.facultyId) === String(matchedFac.id)).length
      : 0

    items.push({
      key: `user:${u.id}`,
      kind: 'workspace',
      userId: u.id,
      facultyId: matchedFac?.id ?? null,
      name: u.name || facultyDisplayName(matchedFac) || 'Instructor',
      email: u.email || matchedFac?.email || '',
      department: u.department || matchedFac?.department || 'General Faculty',
      status: u.status || 'Active',
      courseCount: activeCourseCount,
      userRecord: u,
    })
  }

  for (const f of facultyRaw.value) {
    if (!f || f.possibleDuplicateOf != null) continue
    if (linkedFacultyIds.has(String(f.id))) continue
    const activeCourseCount = coursesRaw.value.filter(
      (c) => !c.archived && String(c.facultyId) === String(f.id)
    ).length
    if (activeCourseCount === 0 && !f.userId) continue

    items.push({
      key: `fac:${f.id}`,
      kind: 'catalog',
      userId: f.userId ?? null,
      facultyId: f.id,
      name: facultyDisplayName(f) || 'Faculty Member',
      email: f.email || '',
      department: f.department || 'Catalog Faculty',
      status: 'Catalog',
      courseCount: activeCourseCount,
      userRecord: null,
    })
  }

  return items
})

const workspaceInstructors = computed(() =>
  instructorDirectory.value.filter((i) => i.kind === 'workspace')
)

const catalogFaculty = computed(() =>
  instructorDirectory.value.filter((i) => i.kind === 'catalog')
)

const enrichedCourses = computed(() => {
  const byFacId = new Map()
  for (const inst of instructorDirectory.value) {
    if (inst.facultyId != null) {
      byFacId.set(String(inst.facultyId), inst)
    }
  }
  const rawFacById = new Map(facultyRaw.value.map((f) => [String(f.id), f]))

  return coursesRaw.value.map((c) => {
    const facKey = c.facultyId != null ? String(c.facultyId) : ''
    let instructor = facKey ? byFacId.get(facKey) || null : null
    if (!instructor && facKey && rawFacById.has(facKey)) {
      const rawFac = rawFacById.get(facKey)
      instructor = {
        key: `fac:${rawFac.id}`,
        kind: rawFac.userId != null ? 'workspace' : 'catalog',
        userId: rawFac.userId ?? null,
        facultyId: rawFac.id,
        name: facultyDisplayName(rawFac) || 'Instructor',
        email: rawFac.email || '',
        department: rawFac.department || '',
      }
    }

    const studentsCount = enrollmentsRaw.value.filter((e) => String(e.courseId) === String(c.id)).length
    const assignmentsCount = assignmentsRaw.value.filter((a) => String(a.courseId) === String(c.id)).length
    const sectionLabel = c.section
      ? (String(c.section).toLowerCase().startsWith('section') ? c.section : `Section ${c.section}`)
      : 'Section A'

    return {
      ...c,
      instructor,
      isAssigned: Boolean(instructor),
      isWorkspaceAssigned: instructor?.kind === 'workspace',
      studentsCount,
      assignmentsCount,
      sectionLabel,
      semesterLabel: c.semester || 'Fall 2026',
    }
  })
})

const activeCourses = computed(() => enrichedCourses.value.filter((c) => !c.archived))
const archivedCourses = computed(() => enrichedCourses.value.filter((c) => c.archived))
const scopedCourses = computed(() => (scopeTab.value === 'archived' ? archivedCourses.value : activeCourses.value))

const termOptions = computed(() => {
  const unique = [...new Set([...TERMS, ...coursesRaw.value.map((c) => c.semester).filter(Boolean)])]
  return [{ value: 'all', label: 'All terms' }, ...unique.map((t) => ({ value: t, label: t }))]
})

const summaryCards = computed(() => {
  const act = activeCourses.value
  const assigned = act.filter((c) => c.isAssigned).length
  const workspaceAssigned = act.filter((c) => c.isWorkspaceAssigned).length
  const unassigned = act.filter((c) => !c.isAssigned).length

  return [
    {
      key: 'all',
      label: 'Active Courses',
      value: act.length,
      note: `${archivedCourses.value.length} archived in catalog`,
      icon: BookOpen,
      active: scopeTab.value === 'active' && assignmentFilter.value === 'all' && instructorFilter.value === 'all',
    },
    {
      key: 'assigned',
      label: 'Assigned to Instructors',
      value: assigned,
      note: `${workspaceAssigned} linked to login accounts`,
      icon: UserCheck,
      active: assignmentFilter.value === 'assigned',
    },
    {
      key: 'unassigned',
      label: 'Unassigned Courses',
      value: unassigned,
      note: unassigned ? 'Needs instructor assignment' : 'All active courses assigned',
      icon: UserX,
      tone: unassigned ? 'amber' : 'neutral',
      active: assignmentFilter.value === 'unassigned',
    },
    {
      key: 'instructors',
      label: 'Workspace Instructors',
      value: workspaceInstructors.value.length,
      note: `${catalogFaculty.value.length} additional catalog faculty`,
      icon: Users,
      active: assignmentFilter.value === 'workspace',
    },
  ]
})

function selectKpiCard(key) {
  scopeTab.value = 'active'
  instructorFilter.value = 'all'
  if (key === 'all') {
    assignmentFilter.value = 'all'
  } else if (key === 'assigned') {
    assignmentFilter.value = assignmentFilter.value === 'assigned' ? 'all' : 'assigned'
  } else if (key === 'unassigned') {
    assignmentFilter.value = assignmentFilter.value === 'unassigned' ? 'all' : 'unassigned'
  } else if (key === 'instructors') {
    assignmentFilter.value = assignmentFilter.value === 'workspace' ? 'all' : 'workspace'
  }
}

const hasActiveFilters = computed(
  () =>
    Boolean(search.value.trim()) ||
    assignmentFilter.value !== 'all' ||
    instructorFilter.value !== 'all' ||
    termFilter.value !== 'all'
)

const filteredCourses = computed(() => {
  const q = search.value.trim().toLowerCase()
  return scopedCourses.value.filter((c) => {
    if (assignmentFilter.value === 'assigned' && !c.isAssigned) return false
    if (assignmentFilter.value === 'workspace' && !c.isWorkspaceAssigned) return false
    if (assignmentFilter.value === 'unassigned' && c.isAssigned) return false
    if (instructorFilter.value !== 'all') {
      if (!c.instructor || c.instructor.key !== instructorFilter.value) return false
    }
    if (termFilter.value !== 'all' && c.semesterLabel !== termFilter.value) return false
    if (!q) return true
    return (
      String(c.code || '').toLowerCase().includes(q) ||
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.enrollmentCode || '').toLowerCase().includes(q) ||
      String(c.instructor?.name || '').toLowerCase().includes(q) ||
      String(c.instructor?.department || '').toLowerCase().includes(q)
    )
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredCourses.value.length / pageSize)))
const currentPage = computed(() => Math.min(page.value, pageCount.value))
const pagedCourses = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredCourses.value.slice(start, start + pageSize)
})

watch([scopeTab, search, assignmentFilter, instructorFilter, termFilter], () => {
  page.value = 1
  const nextQuery = {}
  if (search.value.trim()) nextQuery.q = search.value.trim()
  if (assignmentFilter.value !== 'all') nextQuery.assignment = assignmentFilter.value
  if (instructorFilter.value !== 'all') nextQuery.instructor = instructorFilter.value
  router.replace({ query: nextQuery })
})

watch(
  () => route.query.instructor,
  (inst) => {
    if (typeof inst === 'string' && inst) {
      instructorFilter.value = inst
    }
  }
)

function resetFilters() {
  search.value = ''
  assignmentFilter.value = 'all'
  instructorFilter.value = 'all'
  termFilter.value = 'all'
  page.value = 1
}

function openAssignModal(course) {
  assignTargetCourse.value = course
  assignForm.instructorKey = course.instructor?.key || workspaceInstructors.value[0]?.key || 'none'
  assignForm.section = cleanSectionCode(course.section)
  assignForm.schedule = course.schedule || ''
  assignModalOpen.value = true
}

function closeAssignModal() {
  assignModalOpen.value = false
  assignTargetCourse.value = null
}

async function resolveTargetFacultyId(instructorKey) {
  if (!instructorKey || instructorKey === 'none') {
    return { facultyId: null, instructorName: 'Unassigned' }
  }
  const entry = instructorDirectory.value.find((i) => i.key === instructorKey)
  if (!entry) {
    return { facultyId: null, instructorName: 'Unassigned' }
  }
  if (entry.kind === 'workspace' && entry.userRecord) {
    const fac = await store.ensureInstructorFacultyRecord(entry.userRecord)
    if (fac) {
      const numId = Number(fac.id)
      return {
        facultyId: Number.isFinite(numId) ? numId : fac.id,
        instructorName: entry.name,
      }
    }
  }
  const numId = Number(entry.facultyId)
  return {
    facultyId: Number.isFinite(numId) ? numId : entry.facultyId,
    instructorName: entry.name,
  }
}

async function submitAssignInstructor() {
  const course = assignTargetCourse.value
  if (!course || saving.value) return

  saving.value = true
  try {
    const prevInstructorName = course.instructor?.name || null
    const prevFacultyId = course.facultyId ?? null

    const { facultyId, instructorName } = await resolveTargetFacultyId(assignForm.instructorKey)
    const section = cleanSectionCode(assignForm.section)
    const enrollmentCode =
      course.enrollmentCode || buildEnrollmentCode(course.code, course.semester || 'Fall 2026', section)
    const schedule = assignForm.schedule.trim() || course.schedule || null

    const patchBody = {
      facultyId,
      section,
      enrollmentCode,
      schedule,
    }

    await store.updateCourse(course.id, patchBody)

    const auth = useAuthStore()
    const corrId = createCorrelationId()
    const desc = facultyId
      ? `Assigned ${course.code} · ${course.name} (${ `Section ${section}` }) to ${instructorName}`
      : `Unassigned instructor from ${course.code} · ${course.name}`

    void recordTransaction({
      type: 'Course assignment',
      actor: auth.user?.name || 'Admin',
      actorRole: 'Admin',
      actorEmail: auth.user?.email || '',
      userId: auth.user?.id ?? null,
      description: desc,
      status: 'Success',
      course: `${course.code} · ${course.name}`,
    })

    void logActivity({
      user: auth.user,
      activity_type: 'USER_ACTION',
      module: 'Course Management',
      action: 'UPDATE',
      description: desc,
      reference_id: String(course.id),
    })

    void logAudit({
      actor: auth.user,
      event_category: 'ACADEMIC_RECORD',
      action: facultyId
        ? (prevFacultyId ? 'COURSE_INSTRUCTOR_REASSIGNED' : 'COURSE_INSTRUCTOR_ASSIGNED')
        : 'COURSE_INSTRUCTOR_UNASSIGNED',
      target_type: 'COURSE',
      target_id: String(course.id),
      old_values: {
        courseCode: course.code,
        facultyId: prevFacultyId,
        instructor: prevInstructorName,
      },
      new_values: {
        courseCode: course.code,
        facultyId,
        instructor: facultyId ? instructorName : null,
        section,
      },
      status: 'SUCCESS',
      correlation_id: corrId,
    })

    showToast(
      facultyId
        ? `${course.code} assigned to ${instructorName}`
        : `${course.code} marked unassigned`
    )
    closeAssignModal()
  } catch {
    showToast('Unable to save instructor assignment')
  } finally {
    saving.value = false
  }
}

function openCreateCourseModal(preselectedInstructorKey = '') {
  courseModalMode.value = 'create'
  editingCourseId.value = null
  courseFormError.value = ''
  Object.assign(courseForm, {
    code: '',
    name: '',
    semester: 'Fall 2026',
    section: 'A',
    credits: 3,
    schedule: '',
    description: '',
    instructorKey: preselectedInstructorKey || workspaceInstructors.value[0]?.key || 'none',
  })
  courseModalOpen.value = true
}

function openEditCourseModal(course) {
  courseModalMode.value = 'edit'
  editingCourseId.value = course.id
  courseFormError.value = ''
  Object.assign(courseForm, {
    code: course.code || '',
    name: course.name || '',
    semester: course.semester || 'Fall 2026',
    section: cleanSectionCode(course.section),
    credits: Number(course.credits) || 3,
    schedule: course.schedule || '',
    description: course.description || '',
    instructorKey: course.instructor?.key || 'none',
  })
  courseModalOpen.value = true
}

function closeCourseModal() {
  courseModalOpen.value = false
  courseFormError.value = ''
}

async function submitCourseForm() {
  const code = courseForm.code.trim().toUpperCase()
  const name = courseForm.name.trim()
  if (!code || !name) {
    courseFormError.value = 'Course code and course title are both required.'
    return
  }

  const duplicate = coursesRaw.value.some(
    (c) =>
      String(c.code || '').trim().toUpperCase() === code &&
      (courseModalMode.value !== 'edit' || String(c.id) !== String(editingCourseId.value))
  )
  if (duplicate) {
    courseFormError.value = `A course with code ${code} already exists.`
    return
  }

  saving.value = true
  try {
    const { facultyId, instructorName } = await resolveTargetFacultyId(courseForm.instructorKey)
    const section = cleanSectionCode(courseForm.section)
    const semester = courseForm.semester || 'Fall 2026'
    const enrollmentCode = buildEnrollmentCode(code, semester, section)
    const credits = Math.max(1, Math.min(12, Number(courseForm.credits) || 3))
    const schedule = courseForm.schedule.trim() || null
    const description = courseForm.description.trim() || null
    const auth = useAuthStore()
    const corrId = createCorrelationId()

    if (courseModalMode.value === 'create') {
      const id = nextAutoId(coursesRaw.value)
      const theme = THEMES[coursesRaw.value.length % THEMES.length]
      const newCourse = {
        id,
        code,
        name,
        facultyId,
        icon: 'book',
        theme,
        progress: 0,
        semester,
        section,
        enrollmentCode,
        archived: false,
        description,
        credits,
        schedule,
        outcomes: [],
      }

      const created = await store.createCourse(newCourse)

      const desc = facultyId
        ? `Created course ${code} · ${name} and assigned to ${instructorName}`
        : `Created unassigned course ${code} · ${name}`

      void recordTransaction({
        type: 'Course management',
        actor: auth.user?.name || 'Admin',
        actorRole: 'Admin',
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description: desc,
        status: 'Success',
        course: `${code} · ${name}`,
      })
      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Course Management',
        action: 'CREATE',
        description: desc,
        reference_id: String(created.id),
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACADEMIC_RECORD',
        action: 'COURSE_CREATED',
        target_type: 'COURSE',
        target_id: String(created.id),
        old_values: null,
        new_values: {
          code,
          name,
          semester,
          section,
          facultyId,
          instructor: facultyId ? instructorName : null,
        },
        status: 'SUCCESS',
        correlation_id: corrId,
      })

      showToast(`${code} created${facultyId ? ` and assigned to ${instructorName}` : ''}`)
    } else if (editingCourseId.value != null) {
      const idx = coursesRaw.value.findIndex((c) => String(c.id) === String(editingCourseId.value))
      const existing = idx >= 0 ? coursesRaw.value[idx] : null
      const patch = {
        code,
        name,
        facultyId,
        semester,
        section,
        enrollmentCode: existing?.enrollmentCode || enrollmentCode,
        credits,
        schedule,
        description,
      }

      await store.updateCourse(editingCourseId.value, patch)

      void logActivity({
        user: auth.user,
        activity_type: 'USER_ACTION',
        module: 'Course Management',
        action: 'UPDATE',
        description: `Updated course ${code} · ${name}${facultyId ? ` (Instructor: ${instructorName})` : ' (Unassigned)'}`,
        reference_id: String(editingCourseId.value),
      })
      void logAudit({
        actor: auth.user,
        event_category: 'ACADEMIC_RECORD',
        action: 'COURSE_UPDATED',
        target_type: 'COURSE',
        target_id: String(editingCourseId.value),
        old_values: existing
          ? { code: existing.code, name: existing.name, facultyId: existing.facultyId ?? null, section: existing.section }
          : null,
        new_values: { code, name, facultyId, instructor: facultyId ? instructorName : null, section },
        status: 'SUCCESS',
        correlation_id: corrId,
      })

      showToast(`Updated ${code}`)
    }

    closeCourseModal()
  } catch {
    courseFormError.value = 'Unable to save course changes to JSON DB.'
  } finally {
    saving.value = false
  }
}

async function toggleArchiveCourse(course) {
  if (!course || saving.value) return
  saving.value = true
  try {
    const nextArchived = !course.archived
    await store.updateCourse(course.id, { archived: nextArchived })
    const auth = useAuthStore()
    void logActivity({
      user: auth.user,
      activity_type: 'USER_ACTION',
      module: 'Course Management',
      action: 'UPDATE',
      description: `${nextArchived ? 'Archived' : 'Restored'} course ${course.code}`,
      reference_id: String(course.id),
    })
    void logAudit({
      actor: auth.user,
      event_category: 'ACADEMIC_RECORD',
      action: nextArchived ? 'COURSE_ARCHIVED' : 'COURSE_RESTORED',
      target_type: 'COURSE',
      target_id: String(course.id),
      old_values: { code: course.code, archived: Boolean(course.archived) },
      new_values: { code: course.code, archived: nextArchived },
      status: 'SUCCESS',
    })
    showToast(nextArchived ? `${course.code} archived` : `${course.code} restored to active catalog`)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="admin-courses">
    <!-- Page Header -->
    <header class="ac-heading">
      <div>
        <h1>Course Management</h1>
        <p>Create academic courses and assign or reassign sections to workspace instructors.</p>
      </div>
      <div class="ac-heading-actions">
        <button
          type="button"
          class="ac-btn ac-btn-ghost"
          :disabled="loading"
          @click="loadAll({ manual: true })"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': loading }" aria-hidden="true" />
          {{ loading ? 'Syncing…' : 'Refresh' }}
        </button>
        <button
          type="button"
          class="ac-btn ac-btn-primary"
          @click="openCreateCourseModal()"
        >
          <Plus :size="15" aria-hidden="true" />
          Create &amp; Assign Course
        </button>
      </div>
    </header>

    <!-- KPI Summary Cards -->
    <section class="ac-stats" aria-label="Course assignment summary">
      <button
        v-for="card in summaryCards"
        :key="card.key"
        type="button"
        class="ac-stat"
        :class="[{ 'is-active': card.active }, card.tone ? `tone-${card.tone}` : '']"
        :aria-pressed="card.active"
        @click="selectKpiCard(card.key)"
      >
        <div class="ac-stat-head">
          <span class="ac-stat-label">{{ card.label }}</span>
          <span class="ac-stat-icon" :class="card.tone ? `tone-${card.tone}` : ''" aria-hidden="true">
            <component :is="card.icon" :size="15" />
          </span>
        </div>
        <strong class="ac-stat-val">{{ loading ? '—' : card.value }}</strong>
        <small>{{ card.note }}</small>
      </button>
    </section>

    <!-- Workspace Instructor Teaching Load Strip -->
    <section class="ac-card ac-instructors-strip" aria-label="Workspace instructors teaching load">
      <div class="ac-strip-head">
        <div>
          <h2>Instructor Teaching Load</h2>
          <p>Select an instructor to filter their assigned courses or assign a new course directly.</p>
        </div>
        <NuxtLink to="/admin/users" class="ac-manage-users-link">
          Manage instructor accounts →
        </NuxtLink>
      </div>

      <div v-if="!workspaceInstructors.length && !loading" class="ac-strip-empty">
        No instructor user accounts registered yet. Create an Instructor account in
        <NuxtLink to="/admin/users">User Management</NuxtLink> to assign courses.
      </div>

      <div v-else class="ac-instructor-grid">
        <div
          v-for="inst in workspaceInstructors"
          :key="inst.key"
          class="ac-inst-card"
          :class="{ 'is-selected': instructorFilter === inst.key }"
        >
          <button
            type="button"
            class="ac-inst-select"
            :aria-pressed="instructorFilter === inst.key"
            @click="instructorFilter = instructorFilter === inst.key ? 'all' : inst.key"
          >
            <span class="ac-avatar" aria-hidden="true">{{ initialsOf(inst.name) }}</span>
            <div class="ac-inst-meta">
              <div class="ac-inst-name-row">
                <strong>{{ inst.name }}</strong>
                <span class="ac-load-pill" :class="{ 'is-zero': inst.courseCount === 0 }">
                  {{ inst.courseCount }} {{ inst.courseCount === 1 ? 'course' : 'courses' }}
                </span>
              </div>
              <small>{{ inst.department }} · {{ inst.email }}</small>
            </div>
          </button>

          <button
            type="button"
            class="ac-inst-plus"
            :title="`Create and assign a course to ${inst.name}`"
            :aria-label="`Create and assign a course to ${inst.name}`"
            @click="openCreateCourseModal(inst.key)"
          >
            <Plus :size="14" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>

    <!-- Main Course Assignment Table Card -->
    <section class="ac-card" aria-label="Course catalog and instructor assignments">
      <div class="ac-scope-bar">
        <div class="ac-scope-tabs" role="tablist" aria-label="Course status scope">
          <button
            type="button"
            role="tab"
            class="ac-scope-tab"
            :class="{ 'is-active': scopeTab === 'active' }"
            :aria-selected="scopeTab === 'active'"
            @click="scopeTab = 'active'"
          >
            Active Courses
            <span class="ac-scope-badge">{{ activeCourses.length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="ac-scope-tab"
            :class="{ 'is-active': scopeTab === 'archived' }"
            :aria-selected="scopeTab === 'archived'"
            @click="scopeTab = 'archived'"
          >
            <Archive :size="13" aria-hidden="true" />
            Archived
            <span class="ac-scope-badge">{{ archivedCourses.length }}</span>
          </button>
        </div>

        <span class="ac-count-note" aria-live="polite">
          <strong>{{ filteredCourses.length }}</strong> matching {{ filteredCourses.length === 1 ? 'course' : 'courses' }}
        </span>
      </div>

      <!-- Filter Toolbar -->
      <div class="ac-toolbar">
        <div class="ac-search">
          <Search :size="15" aria-hidden="true" />
          <input
            ref="searchInputRef"
            v-model="search"
            type="search"
            placeholder="Search course code, title, enrollment code, or instructor..."
            aria-label="Search courses"
          >
          <button
            v-if="search"
            type="button"
            class="ac-search-clear"
            aria-label="Clear search"
            @click="search = ''"
          >
            <X :size="13" aria-hidden="true" />
          </button>
          <kbd v-else class="ac-kbd" aria-hidden="true">/</kbd>
        </div>

        <label class="ac-select" :class="{ 'has-value': assignmentFilter !== 'all' }">
          <select v-model="assignmentFilter" aria-label="Filter by assignment status">
            <option value="all">All assignment states</option>
            <option value="assigned">Assigned</option>
            <option value="workspace">Workspace instructor</option>
            <option value="unassigned">Unassigned</option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="ac-select" :class="{ 'has-value': instructorFilter !== 'all' }">
          <select v-model="instructorFilter" aria-label="Filter by instructor">
            <option value="all">All instructors</option>
            <optgroup v-if="workspaceInstructors.length" label="Workspace Instructors">
              <option v-for="i in workspaceInstructors" :key="i.key" :value="i.key">
                {{ i.name }} ({{ i.courseCount }})
              </option>
            </optgroup>
            <optgroup v-if="catalogFaculty.length" label="Catalog Faculty">
              <option v-for="f in catalogFaculty" :key="f.key" :value="f.key">
                {{ f.name }} ({{ f.courseCount }})
              </option>
            </optgroup>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <label class="ac-select" :class="{ 'has-value': termFilter !== 'all' }">
          <select v-model="termFilter" aria-label="Filter by academic term">
            <option v-for="t in termOptions" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
          <ChevronDown :size="14" aria-hidden="true" />
        </label>

        <button
          type="button"
          class="ac-btn ac-btn-ghost"
          :disabled="!hasActiveFilters"
          @click="resetFilters"
        >
          <RotateCcw :size="13" aria-hidden="true" />
          Reset
        </button>
      </div>

      <!-- Loading / Error / Empty States -->
      <div v-if="loading" class="ac-state" role="status" aria-live="polite">
        <div v-for="n in 5" :key="n" class="ac-skeleton-row" />
        <p>Loading course assignments…</p>
      </div>

      <div v-else-if="error" class="ac-state ac-state-error" role="alert">
        <AlertCircle :size="24" aria-hidden="true" />
        <h3>Unable to load courses</h3>
        <p>{{ error }}</p>
        <button type="button" class="ac-btn ac-btn-ghost" @click="loadAll()">Retry</button>
      </div>

      <div v-else-if="!filteredCourses.length" class="ac-state">
        <GraduationCap :size="26" aria-hidden="true" />
        <h3>{{ scopedCourses.length ? 'No matching courses' : 'No courses in this view' }}</h3>
        <p>
          {{
            hasActiveFilters
              ? 'Try clearing your active search or instructor filters.'
              : 'Create a course and assign an instructor to get started.'
          }}
        </p>
        <button v-if="hasActiveFilters" type="button" class="ac-btn ac-btn-ghost" @click="resetFilters">
          Reset filters
        </button>
      </div>

      <!-- Courses Table -->
      <template v-else>
        <div class="ac-table-wrap">
          <table class="ac-table">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Term &amp; Section</th>
                <th scope="col">Assigned Instructor</th>
                <th scope="col">Enrollment</th>
                <th scope="col" class="ac-actions-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="course in pagedCourses" :key="course.id">
                <td data-label="Course">
                  <div class="ac-course-cell">
                    <div class="ac-course-top">
                      <span class="ac-code-pill">{{ course.code }}</span>
                      <strong>{{ course.name }}</strong>
                    </div>
                    <small v-if="course.schedule || course.enrollmentCode">
                      <template v-if="course.schedule">{{ course.schedule }}</template>
                      <template v-if="course.schedule && course.enrollmentCode"> · </template>
                      <code v-if="course.enrollmentCode" class="ac-mono">{{ course.enrollmentCode }}</code>
                    </small>
                  </div>
                </td>

                <td data-label="Term &amp; Section">
                  <div class="ac-term-cell">
                    <strong>{{ course.semesterLabel }}</strong>
                    <small>{{ course.sectionLabel }} · {{ course.credits || 3 }} cr</small>
                  </div>
                </td>

                <td data-label="Assigned Instructor">
                  <div v-if="course.instructor" class="ac-assigned-cell">
                    <span class="ac-avatar" :class="{ 'is-catalog': !course.isWorkspaceAssigned }" aria-hidden="true">
                      {{ initialsOf(course.instructor.name) }}
                    </span>
                    <div class="ac-assigned-meta">
                      <div class="ac-assigned-top">
                        <strong>{{ course.instructor.name }}</strong>
                        <span v-if="course.isWorkspaceAssigned" class="ac-tag ac-tag-green">
                          <CheckCircle2 :size="11" aria-hidden="true" />
                          Workspace
                        </span>
                        <span v-else class="ac-tag ac-tag-muted" title="Seed catalog faculty without a linked login account">
                          Catalog
                        </span>
                      </div>
                      <small>{{ course.instructor.department || course.instructor.email || 'Assigned instructor' }}</small>
                    </div>
                  </div>
                  <span v-else class="ac-tag ac-tag-amber">
                    <UserX :size="12" aria-hidden="true" />
                    Unassigned
                  </span>
                </td>

                <td data-label="Enrollment">
                  <div class="ac-enroll-cell">
                    <strong>{{ course.studentsCount }} {{ course.studentsCount === 1 ? 'student' : 'students' }}</strong>
                    <small>{{ course.assignmentsCount }} {{ course.assignmentsCount === 1 ? 'assignment' : 'assignments' }}</small>
                  </div>
                </td>

                <td class="ac-actions-td" data-label="Actions">
                  <div class="ac-row-actions">
                    <button
                      type="button"
                      class="ac-assign-btn"
                      :class="{ 'is-primary': !course.isWorkspaceAssigned }"
                      @click="openAssignModal(course)"
                    >
                      <UserPlus :size="13" aria-hidden="true" />
                      {{ course.isAssigned ? 'Reassign' : 'Assign Instructor' }}
                    </button>
                    <button
                      type="button"
                      class="ac-icon-btn"
                      :aria-label="`Edit ${course.code}`"
                      title="Edit course details"
                      @click="openEditCourseModal(course)"
                    >
                      <Edit3 :size="14" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      class="ac-icon-btn"
                      :aria-label="course.archived ? `Restore ${course.code}` : `Archive ${course.code}`"
                      :title="course.archived ? 'Restore course' : 'Archive course'"
                      @click="toggleArchiveCourse(course)"
                    >
                      <ArchiveRestore v-if="course.archived" :size="14" aria-hidden="true" />
                      <Archive v-else :size="14" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer v-if="pageCount > 1" class="ac-footer">
          <span>Page {{ currentPage }} of {{ pageCount }}</span>
          <div class="ac-pagination">
            <button type="button" :disabled="currentPage <= 1" @click="page = currentPage - 1">Previous</button>
            <button type="button" :disabled="currentPage >= pageCount" @click="page = currentPage + 1">Next</button>
          </div>
        </footer>
      </template>
    </section>

    <footer class="ac-page-foot">
      Turnly · Administration · Course Management · Only administrators can create courses and assign instructors.
    </footer>

    <!-- MODAL 1: Assign / Reassign Instructor -->
    <Transition name="turnly-modal">
      <div v-if="assignModalOpen && assignTargetCourse" class="ac-backdrop" @click.self="closeAssignModal">
        <form
          ref="assignModalRef"
          class="ac-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ac-assign-title"
          @submit.prevent="submitAssignInstructor"
        >
          <header class="ac-modal-head">
            <div>
              <span class="ac-modal-kicker">{{ assignTargetCourse.code }} · {{ assignTargetCourse.semesterLabel }}</span>
              <h2 id="ac-assign-title">Assign Instructor to {{ assignTargetCourse.name }}</h2>
            </div>
            <button
              id="ac-assign-close"
              type="button"
              class="ac-icon-btn"
              aria-label="Close modal"
              @click="closeAssignModal"
            >
              <X :size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="ac-modal-body">
            <fieldset class="ac-fieldset">
              <legend>Select Assigned Instructor</legend>

              <div v-if="workspaceInstructors.length" class="ac-radio-group">
                <span class="ac-group-caption">Workspace Instructor Accounts</span>
                <label
                  v-for="(inst, idx) in workspaceInstructors"
                  :key="inst.key"
                  class="ac-radio-card"
                  :class="{ 'is-checked': assignForm.instructorKey === inst.key }"
                >
                  <input
                    :id="idx === 0 ? 'ac-assign-select-first' : undefined"
                    v-model="assignForm.instructorKey"
                    type="radio"
                    name="assignedInstructor"
                    :value="inst.key"
                  >
                  <span class="ac-avatar" aria-hidden="true">{{ initialsOf(inst.name) }}</span>
                  <span class="ac-radio-info">
                    <strong>{{ inst.name }}</strong>
                    <small>{{ inst.department }} · {{ inst.email }}</small>
                  </span>
                  <span class="ac-load-pill">{{ inst.courseCount }} assigned</span>
                </label>
              </div>

              <div v-if="catalogFaculty.length" class="ac-radio-group">
                <span class="ac-group-caption">Catalog Faculty (No Login Account)</span>
                <label
                  v-for="fac in catalogFaculty"
                  :key="fac.key"
                  class="ac-radio-card"
                  :class="{ 'is-checked': assignForm.instructorKey === fac.key }"
                >
                  <input
                    v-model="assignForm.instructorKey"
                    type="radio"
                    name="assignedInstructor"
                    :value="fac.key"
                  >
                  <span class="ac-avatar is-catalog" aria-hidden="true">{{ initialsOf(fac.name) }}</span>
                  <span class="ac-radio-info">
                    <strong>{{ fac.name }}</strong>
                    <small>Catalog record</small>
                  </span>
                  <span class="ac-load-pill">{{ fac.courseCount }} assigned</span>
                </label>
              </div>

              <label
                class="ac-radio-card ac-radio-unassign"
                :class="{ 'is-checked': assignForm.instructorKey === 'none' }"
              >
                <input
                  v-model="assignForm.instructorKey"
                  type="radio"
                  name="assignedInstructor"
                  value="none"
                >
                <span class="ac-avatar is-unassigned" aria-hidden="true"><UserX :size="14" /></span>
                <span class="ac-radio-info">
                  <strong>Unassigned</strong>
                  <small>Leave this course without an assigned instructor for now</small>
                </span>
              </label>
            </fieldset>

            <div class="ac-form-row">
              <div class="ac-field">
                <label for="ac-assign-sec">Section</label>
                <input id="ac-assign-sec" v-model="assignForm.section" type="text" placeholder="A">
              </div>
              <div class="ac-field">
                <label for="ac-assign-sched">Class Schedule</label>
                <input
                  id="ac-assign-sched"
                  v-model="assignForm.schedule"
                  type="text"
                  placeholder="Mon / Wed · 1:00 PM – 2:30 PM"
                >
              </div>
            </div>
          </div>

          <footer class="ac-modal-foot">
            <button type="button" class="ac-btn ac-btn-ghost" @click="closeAssignModal">Cancel</button>
            <button type="submit" class="ac-btn ac-btn-primary" :disabled="saving">
              {{ saving ? 'Saving…' : 'Save Assignment' }}
            </button>
          </footer>
        </form>
      </div>
    </Transition>

    <!-- MODAL 2: Create / Edit Course -->
    <Transition name="turnly-modal">
      <div v-if="courseModalOpen" class="ac-backdrop" @click.self="closeCourseModal">
        <form
          ref="courseModalRef"
          class="ac-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ac-course-modal-title"
          @submit.prevent="submitCourseForm"
        >
          <header class="ac-modal-head">
            <div>
              <span class="ac-modal-kicker">Course Catalog</span>
              <h2 id="ac-course-modal-title">
                {{ courseModalMode === 'create' ? 'Create & Assign Course' : 'Edit Course & Instructor' }}
              </h2>
            </div>
            <button type="button" class="ac-icon-btn" aria-label="Close modal" @click="closeCourseModal">
              <X :size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="ac-modal-body">
            <p v-if="courseFormError" class="ac-form-error" role="alert">{{ courseFormError }}</p>

            <div class="ac-form-row">
              <div class="ac-field">
                <label for="ac-course-code">Course Code *</label>
                <input id="ac-course-code" v-model="courseForm.code" type="text" placeholder="CS 301" required>
              </div>
              <div class="ac-field">
                <label for="ac-course-term">Academic Term</label>
                <select id="ac-course-term" v-model="courseForm.semester">
                  <option v-for="t in TERMS" :key="t" :value="t">{{ t }}</option>
                </select>
              </div>
            </div>

            <div class="ac-field">
              <label for="ac-course-name">Course Title *</label>
              <input id="ac-course-name" v-model="courseForm.name" type="text" placeholder="Operating Systems" required>
            </div>

            <div class="ac-field">
              <label for="ac-course-inst">Assigned Instructor</label>
              <select id="ac-course-inst" v-model="courseForm.instructorKey">
                <option value="none">— Unassigned (assign later) —</option>
                <optgroup v-if="workspaceInstructors.length" label="Workspace Instructors">
                  <option v-for="i in workspaceInstructors" :key="i.key" :value="i.key">
                    {{ i.name }} · {{ i.department }} ({{ i.email }})
                  </option>
                </optgroup>
                <optgroup v-if="catalogFaculty.length" label="Catalog Faculty">
                  <option v-for="f in catalogFaculty" :key="f.key" :value="f.key">
                    {{ f.name }}
                  </option>
                </optgroup>
              </select>
            </div>

            <div class="ac-form-row ac-form-row--three">
              <div class="ac-field">
                <label for="ac-course-sec">Section</label>
                <input id="ac-course-sec" v-model="courseForm.section" type="text" placeholder="A">
              </div>
              <div class="ac-field">
                <label for="ac-course-cr">Credits</label>
                <input id="ac-course-cr" v-model.number="courseForm.credits" type="number" min="1" max="12">
              </div>
              <div class="ac-field">
                <label for="ac-course-sched">Schedule</label>
                <input id="ac-course-sched" v-model="courseForm.schedule" type="text" placeholder="Tue / Thu · 10:00 AM">
              </div>
            </div>

            <div class="ac-field">
              <label for="ac-course-desc">Course Description</label>
              <textarea
                id="ac-course-desc"
                v-model="courseForm.description"
                rows="3"
                placeholder="Syllabus overview and core learning objectives..."
              />
            </div>
          </div>

          <footer class="ac-modal-foot">
            <button type="button" class="ac-btn ac-btn-ghost" @click="closeCourseModal">Cancel</button>
            <button type="submit" class="ac-btn ac-btn-primary" :disabled="saving">
              {{ saving ? 'Saving…' : courseModalMode === 'create' ? 'Create Course' : 'Save Changes' }}
            </button>
          </footer>
        </form>
      </div>
    </Transition>

    <Transition name="turnly-toast">
      <div v-if="toast" class="ac-toast" role="status" aria-live="polite">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-courses.css"></style>
