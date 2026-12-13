<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import {
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  UserRoundPlus,
} from 'lucide-vue-next'
import AssignDepartmentInstructorModal from '~/components/admin/departments/AssignDepartmentInstructorModal.vue'
import CreateDepartmentModal from '~/components/admin/departments/CreateDepartmentModal.vue'
import { useAdminDepartmentsStore } from '~/stores/admin-departments'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const store = useAdminDepartmentsStore()
const {
  departments,
  loading,
  refreshing,
  saving,
  error,
  createError,
  assignmentError,
  notice,
  query,
  statusFilter,
  filteredRows,
  assignedInstructorCount,
  needsInstructorCount,
  activeCourseCount,
  instructorOptions,
} = storeToRefs(store)
const modalOpen = ref(false)
const assignModalOpen = ref(false)
const assignDepartment = ref(null)
let noticeTimer

const todayLabel = computed(() =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
)

function openCreateModal() {
  store.clearCreateError()
  modalOpen.value = true
}

function closeModal() {
  if (!saving.value) modalOpen.value = false
}

function openAssignModal(department) {
  store.clearAssignmentError()
  assignDepartment.value = department
  assignModalOpen.value = true
}

function closeAssignModal() {
  if (saving.value) return
  assignModalOpen.value = false
  assignDepartment.value = null
}

async function submitDepartment(form) {
  const result = await store.createDepartment(form)
  if (result.ok) modalOpen.value = false
}

async function submitAssignment(instructorUserId) {
  const assigned = await store.assignInstructor(assignDepartment.value, instructorUserId)
  if (assigned) closeAssignModal()
}

function initials(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?'
}

watch(notice, (message) => {
  if (!message) return
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => store.dismissNotice(), 2800)
})
onBeforeUnmount(() => clearTimeout(noticeTimer))

await store.load()
</script>

<template>
  <main class="departments-page">
    <header class="dept-heading">
      <div>
        <h1>Departments</h1>
        <p>Create academic departments and assign instructors to manage course delivery.</p>
      </div>
      <div class="dept-heading-actions">
        <span class="dept-date"><CalendarDays :size="14" />{{ todayLabel }}</span>
        <button class="dept-button dept-button-secondary" type="button" :disabled="refreshing" @click="store.load(true)">
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>
        <button class="dept-button dept-button-primary" type="button" @click="openCreateModal">
          <Plus :size="15" /> Create Department
        </button>
      </div>
    </header>

    <div v-if="error" class="dept-alert" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="store.load(true)">Try again</button>
    </div>

    <section class="dept-stats" aria-label="Department summary">
      <article class="dept-stat">
        <div class="dept-stat-head"><span>Total Departments</span><span class="dept-stat-icon tone-indigo"><Building2 :size="15" /></span></div>
        <strong>{{ departments.length }}</strong>
      </article>
      <article class="dept-stat">
        <div class="dept-stat-head"><span>Assigned Instructors</span><span class="dept-stat-icon tone-green"><UserRound :size="15" /></span></div>
        <strong>{{ assignedInstructorCount }}</strong>
      </article>
      <article class="dept-stat">
        <div class="dept-stat-head"><span>Needs Instructor</span><span class="dept-stat-icon tone-amber"><UserRoundPlus :size="15" /></span></div>
        <strong>{{ needsInstructorCount }}</strong>
      </article>
      <article class="dept-stat">
        <div class="dept-stat-head"><span>Active Courses</span><span class="dept-stat-icon tone-blue"><BookOpen :size="15" /></span></div>
        <strong>{{ activeCourseCount }}</strong>
      </article>
    </section>

    <section class="dept-panel">
      <div class="dept-panel-head">
        <div class="dept-title">
          <h2>All Departments</h2>
          <span class="dept-count">{{ filteredRows.length }}</span>
        </div>
        <div class="dept-filters">
          <label class="dept-search">
            <Search :size="14" />
            <input v-model="query" type="search" placeholder="Filter departments..." aria-label="Filter departments">
          </label>
          <label class="dept-status-select">
            <select v-model="statusFilter" aria-label="Filter by department status">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="unassigned">Unassigned</option>
            </select>
            <ChevronDown :size="13" />
          </label>
        </div>
      </div>
      <div class="dept-table-wrap">
        <table class="dept-table">
          <thead>
            <tr>
              <th>Department</th>
              <th>Assigned Instructors</th>
              <th>Courses</th>
              <th>Status</th>
              <th>Assign</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="5" class="dept-empty">Loading department data...</td>
            </tr>
            <tr v-else-if="!filteredRows.length">
              <td colspan="5" class="dept-empty">No departments match your filters.</td>
            </tr>
            <tr v-for="department in filteredRows" v-else :key="department.departmentId">
              <td class="dept-name-cell">
                <strong>{{ department.departmentName }}</strong>
                <span v-if="department.code" class="dept-code">{{ department.code }}</span>
                <p>{{ department.description || 'No description provided.' }}</p>
              </td>
              <td>
                <div v-if="department.assignedFaculty.length" class="dept-instructors">
                  <span v-for="member in department.assignedFaculty" :key="member.id" class="dept-instructor-chip">
                    <span class="dept-avatar">{{ initials(member.name) }}</span>
                    {{ member.name }}
                  </span>
                </div>
                <span v-else class="dept-muted">No instructor assigned</span>
              </td>
              <td class="dept-course-count">{{ department.activeCourses.length }}</td>
              <td><span class="dept-status" :class="department.status === 'Active' ? 'is-active' : 'is-unassigned'">{{ department.status }}</span></td>
              <td>
                <button class="dept-assign-button" type="button" @click="openAssignModal(department)">
                  <UserRoundPlus :size="13" />
                  {{ department.status === 'Active' ? 'Reassign' : 'Assign' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <Transition name="dept-toast">
      <div v-if="notice" class="dept-toast" role="status"><Check :size="15" />{{ notice }}</div>
    </Transition>

    <CreateDepartmentModal
      :open="modalOpen"
      :saving="saving"
      :error="createError"
      :instructors="instructorOptions"
      @close="closeModal"
      @submit="submitDepartment"
    />

    <AssignDepartmentInstructorModal
      :open="assignModalOpen"
      :department="assignDepartment"
      :instructors="instructorOptions"
      :saving="saving"
      :error="assignmentError"
      @close="closeAssignModal"
      @submit="submitAssignment"
    />
  </main>
</template>

<style scoped src="~/assets/css/admin-departments.css"></style>