<script setup>
import { storeToRefs } from 'pinia'
import { ChevronDown, RefreshCw } from 'lucide-vue-next'
import { useAdminDashboardStore } from '~/stores/admin-dashboard'

definePageMeta({
  middleware: 'auth',
  role: 'admin',
})

const store = useAdminDashboardStore()
const {
  period,
  periods,
  logRoleFilter,
  logRoles,
  users: usersList,
  transactions: transactionsList,
  refreshing,
  error,
  stats,
  periodSubtitle,
} = storeToRefs(store)
await store.load()

const todayLabel = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const refreshDashboard = () => store.load(true)
</script>

<template>
  <div class="admin-dashboard">
    <header class="admin-heading">
      <div>
        <h1>Admin Dashboard</h1>
        <p>Access control, user activity, and platform performance.</p>
      </div>
      <div class="admin-heading-right">
        <div class="admin-date">{{ todayLabel }}</div>
        <button
          type="button"
          class="admin-refresh-btn"
          :disabled="refreshing"
          @click="refreshDashboard"
        >
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          {{ refreshing ? 'Refreshing...' : 'Refresh' }}
        </button>
      </div>
    </header>

    <div v-if="error" class="admin-dashboard-error" role="alert">{{ error }}</div>

    <AdminDashboardStatsGrid :stats="stats" :class="{ 'is-refreshing': refreshing }" />

    <section class="admin-panel period-panel">
      <div class="admin-panel-head">
        <div>
          <h2>Platform statistics</h2>
          <p>{{ periodSubtitle }}</p>
        </div>
        <label class="period-select">
          <select v-model="period" aria-label="Statistics period">
            <option v-for="item in periods" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="14" />
        </label>
      </div>
    </section>

    <div class="admin-analytics-grid">
      <AdminDashboardTransactionGraph
        v-model:role-filter="logRoleFilter"
        :roles="logRoles"
        :period="period"
        :transactions="transactionsList"
      />

      <AdminDashboardCalendar :transactions="transactionsList" />
    </div>

    <AdminDashboardAnalyticsCharts
      :period="period"
      :users="usersList"
      :transactions="transactionsList"
    />

    <footer class="admin-footer">Turnly · Administration · All times shown in local workspace time</footer>
  </div>
</template>

<style src="~/assets/css/admin-dashboard.css"></style>
