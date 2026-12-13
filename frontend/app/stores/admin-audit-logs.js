import { defineStore } from 'pinia'
import { fetchAuditLogs } from '~/utils/audit-logs'

export const useAdminAuditLogsStore = defineStore('admin-audit-logs', {
  state: () => ({
    records: [],
    loading: true,
    error: '',
  }),

  actions: {
    async load() {
      this.loading = true
      this.error = ''
      try {
        this.records = await fetchAuditLogs({ strict: true })
        return true
      } catch (error) {
        this.error = error?.message || 'Unable to load audit_logs from JSON DB.'
        return false
      } finally {
        this.loading = false
      }
    },
  },
})
