<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Plus, RefreshCw } from 'lucide-vue-next'
import { useAdminUsersStore } from '~/stores/admin-users'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const store = useAdminUsersStore()
const {
  search,
  roleFilter,
  statusFilter,
  saving,
  refreshing,
  page,
  toast,
  formErrors,
  totalCount,
  activeCount,
  inactiveCount,
  filteredUsers,
  pageCount,
  pagedUsers,
  showingStart,
  showingEnd,
} = storeToRefs(store)
const openMenuId = ref(null)
const modalMode = ref(null) // null | 'add' | 'edit'
const editingId = ref(null)
const deleteTarget = ref(null)

const form = ref({
  name: '',
  email: '',
  role: 'Student',
  status: 'Active',
  studentId: '',
  department: '',
})

watch([search, roleFilter, statusFilter], () => {
  page.value = 1
})

const loadUsers = (manual = false) => store.loadUsers(manual)

function openAddModal() {
  openMenuId.value = null
  editingId.value = null
  store.clearFormErrors()
  form.value = { name: '', email: '', role: 'Student', status: 'Active', studentId: '', department: '' }
  modalMode.value = 'add'
}

function openEditModal(user) {
  openMenuId.value = null
  editingId.value = user.id
  store.clearFormErrors()
  form.value = {
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    studentId: user.studentId || '',
    department: user.department || '',
  }
  modalMode.value = 'edit'
}

function closeModal() {
  modalMode.value = null
  editingId.value = null
  store.clearFormErrors()
}

function clearFormError(field) {
  store.clearFormError(field)
}

async function saveUser() {
  const saved = await store.saveUser({
    mode: modalMode.value,
    editingId: editingId.value,
    form: form.value,
  })
  if (saved) closeModal()
}

async function toggleStatus(user) {
  openMenuId.value = null
  await store.toggleStatus(user.id)
}

function confirmDelete(user) {
  openMenuId.value = null
  deleteTarget.value = user
}

async function removeUser(user) {
  if (!user) return
  openMenuId.value = null
  if (await store.removeUser(user.id)) deleteTarget.value = null
}

function detailLabel(user) {
  if (user.role === 'Student') return user.studentId ? `ID · ${user.studentId}` : 'Student account'
  if (user.role === 'Instructor') return user.department || 'Faculty'
  return 'Platform Admin'
}

function onDocClick(e) {
  if (!e.target?.closest?.('.um-actions')) openMenuId.value = null
}

useEscapeKey(() => {
  closeModal()
  deleteTarget.value = null
  openMenuId.value = null
})

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

await store.loadUsers()
</script>

<template>
  <div class="user-management">
    <header class="um-heading">
      <div>
        <h1>Users Management</h1>
        <p>Manage the students, instructors, and administrators using Turnly.</p>
      </div>
      <div class="um-heading-actions">
        <button class="um-refresh-button" type="button" :disabled="refreshing" @click="loadUsers(true)">
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>
        <button class="um-add-button" type="button" @click="openAddModal">
          <Plus :size="15" />
          Add User
        </button>
      </div>
    </header>

    <AdminUsersStatsGrid
      :class="{ 'is-refreshing': refreshing }"
      :total="totalCount"
      :active="activeCount"
      :inactive="inactiveCount"
    />

    <AdminUsersTableCard
      :class="{ 'is-refreshing': refreshing }"
      v-model:search="search"
      v-model:role-filter="roleFilter"
      v-model:status-filter="statusFilter"
      v-model:page="page"
      :users="pagedUsers"
      :total-filtered="filteredUsers.length"
      :page-count="pageCount"
      :showing-start="showingStart"
      :showing-end="showingEnd"
      :open-menu-id="openMenuId"
      :detail-label="detailLabel"
      @edit="openEditModal"
      @confirm-delete="confirmDelete"
      @toggle-status="toggleStatus"
      @toggle-menu="openMenuId = openMenuId === $event ? null : $event"
    />

    <AdminUsersModals
      :modal-mode="modalMode"
      :form="form"
      :errors="formErrors"
      :saving="saving"
      :delete-target="deleteTarget"
      @close-modal="closeModal"
      @clear-error="clearFormError"
      @save-user="saveUser"
      @cancel-delete="deleteTarget = null"
      @confirm-remove="removeUser"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="um-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style src="~/assets/css/admin-users.css"></style>
