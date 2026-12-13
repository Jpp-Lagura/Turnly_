import { defineStore } from 'pinia'
import { apiFetch } from '~/utils/api'
import { isTransactionToday } from '~/utils/transactions'

const PERIOD_SUBTITLES = {
  Today: 'Activity across today’s logged transactions',
  'This Week': 'Transactions and activity steps across the last 7 days',
  'This Month': 'Transactions and activity steps across the last 32 days',
  'This Year': 'Monthly transactions across the last 9 months',
}

function messageFrom(error) {
  const message = error?.data?.message ?? error?.response?._data?.message
  return Array.isArray(message) ? message.join(' ') : message || 'Unable to load dashboard data.'
}

export const useAdminDashboardStore = defineStore('admin-dashboard', {
  state: () => ({
    users: [],
    transactions: [],
    period: 'This Week',
    logRoleFilter: 'All',
    loading: true,
    refreshing: false,
    error: '',
  }),

  getters: {
    periods: () => ['Today', 'This Week', 'This Month', 'This Year'],
    logRoles: () => ['All', 'Student', 'Instructor', 'Admin'],
    transactionsTodayCount: (state) =>
      state.transactions.filter((transaction) => isTransactionToday(transaction)).length,
    activeUsersCount: (state) =>
      state.users.filter((user) => (user.status || 'Active') === 'Active').length,
    stats() {
      return [
        { label: 'Total Users', value: this.users.length.toLocaleString(), icon: 'users', tone: 'indigo' },
        { label: 'Active Users', value: this.activeUsersCount.toLocaleString(), icon: 'new', tone: 'blue' },
        { label: 'Total Transactions', value: this.transactions.length.toLocaleString(), icon: 'card', tone: 'amber' },
        { label: 'Transactions Today', value: this.transactionsTodayCount.toLocaleString(), icon: 'activity', tone: 'green' },
      ]
    },
    periodSubtitle: (state) => PERIOD_SUBTITLES[state.period] ?? PERIOD_SUBTITLES['This Week'],
  },

  actions: {
    async load(manual = false) {
      if (manual) this.refreshing = true
      else this.loading = true
      this.error = ''
      try {
        const [users, transactions] = await Promise.all([
          apiFetch('users'),
          apiFetch('transactions'),
        ])
        if (!Array.isArray(users) || !Array.isArray(transactions)) {
          throw new TypeError('The users and transactions endpoints must return arrays.')
        }
        this.users = users
        this.transactions = transactions
        return true
      } catch (error) {
        this.error = messageFrom(error)
        return false
      } finally {
        this.loading = false
        this.refreshing = false
      }
    },
  },
})
