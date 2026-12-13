<script setup>
import { ChevronDown, MoreHorizontal, Search } from 'lucide-vue-next'

defineProps({
  search: { type: String, required: true },
  roleFilter: { type: String, required: true },
  statusFilter: { type: String, required: true },
  users: { type: Array, required: true },
  totalFiltered: { type: Number, required: true },
  page: { type: Number, required: true },
  pageCount: { type: Number, required: true },
  showingStart: { type: Number, required: true },
  showingEnd: { type: Number, required: true },
  openMenuId: { type: [String, Number, null], default: null },
  detailLabel: { type: Function, required: true },
})

const emit = defineEmits([
  'update:search',
  'update:roleFilter',
  'update:statusFilter',
  'update:page',
  'edit',
  'confirmDelete',
  'toggleStatus',
  'toggleMenu',
])
</script>

<template>
  <section class="um-directory">
    <div class="um-dir-head">
      <div>
        <h2>User directory</h2>
        <p>Manage all active and inactive accounts on your platform.</p>
      </div>
    </div>

    <div class="um-toolbar">
      <label class="um-search">
        <Search :size="15" />
        <input
          :value="search"
          type="search"
          placeholder="Search users by name, email, or ID..."
          aria-label="Search users"
          @input="emit('update:search', $event.target.value)"
        >
      </label>
      <div class="um-filters">
        <label class="um-select">
          <select
            :value="roleFilter"
            aria-label="Filter by role"
            @change="emit('update:roleFilter', $event.target.value)"
          >
            <option value="All">All roles</option>
            <option value="Student">Student</option>
            <option value="Instructor">Instructor</option>
            <option value="Admin">Admin</option>
          </select>
          <ChevronDown :size="14" />
        </label>
        <label class="um-select">
          <select
            :value="statusFilter"
            aria-label="Filter by status"
            @change="emit('update:statusFilter', $event.target.value)"
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </div>

    <div class="um-table-wrap">
      <table class="um-table">
        <thead>
          <tr>
            <th>User</th>
            <th>ID / Department</th>
            <th>Role</th>
            <th>Status</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>
              <div class="um-user">
                <span class="um-avatar" :style="{ backgroundColor: user.color }">{{ user.avatar }}</span>
                <div>
                  <strong>{{ user.name }}</strong>
                  <small>{{ user.email }}</small>
                </div>
              </div>
            </td>
            <td class="um-muted">{{ detailLabel(user) }}</td>
            <td><span class="um-role" :class="user.role.toLowerCase()">{{ user.role }}</span></td>
            <td><span class="um-status" :class="{ inactive: user.status === 'Inactive' }"><i />{{ user.status }}</span></td>
            <td class="um-actions">
              <button type="button" class="um-edit-btn" @click="emit('edit', user)">Edit</button>
              <button type="button" class="um-delete-btn" @click="emit('confirmDelete', user)">Delete</button>
              <button
                type="button"
                class="um-more-btn"
                aria-label="More actions"
                @click.stop="emit('toggleMenu', user.id)"
              >
                <MoreHorizontal :size="16" />
              </button>
              <div v-if="openMenuId === user.id" class="um-action-menu">
                <NuxtLink
                  v-if="user.role === 'Instructor'"
                  :to="`/admin/courses?instructor=user:${user.id}`"
                >
                  Assign courses
                </NuxtLink>
                <NuxtLink
                  v-if="user.role === 'Student'"
                  :to="`/admin/courses?assignStudent=${user.id}`"
                >
                  Assign to course
                </NuxtLink>
                <button type="button" @click="emit('toggleStatus', user)">
                  Mark {{ user.status === 'Active' ? 'inactive' : 'active' }}
                </button>
                <button class="danger" type="button" @click="emit('confirmDelete', user)">Delete user</button>
              </div>
            </td>
          </tr>
          <tr v-if="users.length === 0">
            <td colspan="5" class="um-empty">No users match your filters.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <footer class="um-footer">
      <span>Showing {{ showingStart }} to {{ showingEnd }} of {{ totalFiltered }} users</span>
      <div class="um-pagination">
        <button type="button" :disabled="page <= 1" @click="emit('update:page', page - 1)">Previous</button>
        <button
          v-for="p in pageCount"
          :key="p"
          type="button"
          :class="{ current: p === page }"
          @click="emit('update:page', p)"
        >
          {{ p }}
        </button>
        <button type="button" :disabled="page >= pageCount" @click="emit('update:page', page + 1)">Next</button>
      </div>
    </footer>
  </section>
</template>
