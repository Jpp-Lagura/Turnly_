import { defineStore } from 'pinia'
import {
  archiveActivityLogsOlderThan,
  fetchActivityLogs,
  getActivityRetentionSettings,
  purgeArchivedActivityLogs,
  saveActivityRetentionSettings,
  setActivityLogArchived,
} from '~/utils/activity-logs'

export const useAdminActivityLogsStore = defineStore('admin-activity-logs', {
  state: () => ({
    records: [],
    loading: true,
    error: '',
    busyRetention: false,
    lastRefreshedAt: null,
    retentionPolicy: { retentionDays: 90, autoArchive: false },
  }),

  actions: {
    loadRetentionPolicy() {
      this.retentionPolicy = getActivityRetentionSettings()
    },

    saveRetentionPolicy(policy) {
      this.retentionPolicy = saveActivityRetentionSettings(policy)
      return this.retentionPolicy
    },

    async load({ runAutoArchive = false, autoArchiveAllowed = false } = {}) {
      this.loading = true
      this.error = ''
      try {
        let records = await fetchActivityLogs({ strict: true })
        let archivedCount = 0
        if (runAutoArchive && autoArchiveAllowed && this.retentionPolicy.autoArchive) {
          const result = await archiveActivityLogsOlderThan(this.retentionPolicy.retentionDays, records)
          archivedCount = result.archivedCount
          if (archivedCount > 0) records = await fetchActivityLogs({ strict: true })
        }
        this.records = records
        this.lastRefreshedAt = new Date()
        return { ok: true, archivedCount }
      } catch (error) {
        this.error = error?.message || 'Unable to load activity_logs from JSON DB.'
        return { ok: false, archivedCount: 0 }
      } finally {
        this.loading = false
      }
    },

    async archiveOlder(days) {
      this.busyRetention = true
      try {
        const result = await archiveActivityLogsOlderThan(days, this.records)
        const loaded = await this.load()
        if (!loaded.ok) throw new Error(this.error)
        return result.archivedCount
      } finally {
        this.busyRetention = false
      }
    },

    async toggleArchived(record) {
      this.busyRetention = true
      try {
        await setActivityLogArchived(record.id, !record.archived)
        const loaded = await this.load()
        if (!loaded.ok) throw new Error(this.error)
        return !record.archived
      } finally {
        this.busyRetention = false
      }
    },

    async purgeArchived() {
      this.busyRetention = true
      try {
        const result = await purgeArchivedActivityLogs(this.records)
        const loaded = await this.load()
        if (!loaded.ok) throw new Error(this.error)
        return result.purgedCount
      } finally {
        this.busyRetention = false
      }
    },
  },
})
