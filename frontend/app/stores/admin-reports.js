import { defineStore } from 'pinia'
import { fetchTables } from '~/utils/db'
import {
  buildAuditSummaryRows,
  buildCourseReportRows,
  buildDualTrendSeries,
  buildExportDataset,
  buildKpiSummary,
  buildOutcomeMastery,
  buildSubmissionBreakdown,
  buildTransactionMix,
  buildUserActivityRows,
  isInRange,
  scopeDataByTerm,
} from '~/utils/admin-reports'
import { downloadBlob, toCsv } from '~/utils/download'
import { capitalizeRole, recordTransaction } from '~/utils/transactions'
import { createCorrelationId, logActivity } from '~/utils/activity-logs'
import { logAudit } from '~/utils/audit-logs'
import { useAuthStore } from '~/stores/auth'

const TABLES = [
  'users',
  'courses',
  'faculty',
  'students',
  'enrollments',
  'assignments',
  'submissions',
  'rubricScores',
  'transactions',
]

export const useAdminReportsStore = defineStore('admin-reports', {
  state: () => ({
    termFilter: 'all',
    rangeFilter: 'all',
    chartPeriod: 'This Week',
    activeTab: 'courses',
    loading: true,
    refreshing: false,
    error: '',
    rawData: {
      users: [],
      courses: [],
      faculty: [],
      students: [],
      enrollments: [],
      assignments: [],
      submissions: [],
      rubricScores: [],
      transactions: [],
    },
  }),

  getters: {
    rangeOptions: () => [
      { value: 'all', label: 'All time' },
      { value: 'today', label: 'Today' },
      { value: '7d', label: 'Last 7 days' },
      { value: '30d', label: 'Last 30 days' },
    ],
    periodOptions: () => ['Today', 'This Week', 'This Month', 'This Year'],
    termOptions: (state) => {
      const unique = [...new Set(state.rawData.courses.map((course) => course.semester || 'Fall 2026'))]
      return [
        { value: 'all', label: 'All terms' },
        ...unique.map((semester) => ({ value: semester, label: semester })),
      ]
    },
    termScoped: (state) => scopeDataByTerm(state.rawData, state.termFilter),
    rangedSubmissions() {
      return this.rangeFilter === 'all'
        ? this.termScoped.scopedSubmissions
        : this.termScoped.scopedSubmissions.filter((submission) =>
            isInRange(submission.submittedAt, this.rangeFilter)
          )
    },
    rangedTransactions() {
      const allowedCourseCodes = new Set(this.termScoped.scopedCourses.map((course) => course.code).filter(Boolean))
      return this.rawData.transactions.filter((transaction) => {
        if (!isInRange(transaction.time || transaction.createdAt, this.rangeFilter)) return false
        if (this.termFilter !== 'all' && transaction.course) {
          return allowedCourseCodes.has(transaction.course)
        }
        return true
      })
    },
    kpiCards() {
      return buildKpiSummary({
        ...this.termScoped,
        scopedSubmissions: this.rangedSubmissions,
        scopedTransactions: this.rangedTransactions,
      })
    },
    submissionBreakdown() {
      return buildSubmissionBreakdown(this.rangedSubmissions)
    },
    outcomeMastery() {
      return buildOutcomeMastery(this.termScoped.scopedRubricScores)
    },
    transactionMix() {
      return buildTransactionMix(this.rangedTransactions)
    },
    dualTrendSeries() {
      return buildDualTrendSeries(this.termScoped.scopedSubmissions, this.rawData.transactions, this.chartPeriod)
    },
    courseRows() {
      return buildCourseReportRows({
        ...this.termScoped,
        scopedSubmissions: this.rangedSubmissions,
        faculty: this.rawData.faculty,
      })
    },
    userRows() {
      return buildUserActivityRows({
        users: this.rawData.users,
        students: this.rawData.students,
        submissions: this.rangedSubmissions,
        assignments: this.termScoped.scopedAssignments,
        transactions: this.rangedTransactions,
      })
    },
    auditRows() {
      return buildAuditSummaryRows(this.rangedTransactions)
    },
  },

  actions: {
    async load(manual = false) {
      if (manual) this.refreshing = true
      else this.loading = true
      this.error = ''
      try {
        this.rawData = await fetchTables(TABLES)
        return true
      } catch (error) {
        this.error = error?.message || 'Unable to load reports and analytics.'
        return false
      } finally {
        this.loading = false
        this.refreshing = false
      }
    },

    exportReport(targetTab = this.activeTab) {
      const dataset = buildExportDataset(targetTab, {
        courses: this.courseRows,
        users: this.userRows,
        audit: this.auditRows,
      })
      if (!dataset.rows.length) return { exported: false, message: 'No records available to export' }

      downloadBlob(toCsv([dataset.headers, ...dataset.rows]), dataset.filename, 'text/csv;charset=utf-8')
      const auth = useAuthStore()
      const correlationId = createCorrelationId()
      const description = `Exported ${dataset.filename} (${dataset.rows.length} rows)`
      void recordTransaction({
        type: 'Settings',
        actor: auth.user?.name || 'Admin',
        actorRole: capitalizeRole(auth.user?.role || 'Admin'),
        actorEmail: auth.user?.email || '',
        userId: auth.user?.id ?? null,
        description,
        status: 'Success',
      })
      void logActivity({
        user: auth.user,
        activity_type: 'REPORT',
        module: 'Reports & Analytics',
        action: 'EXPORT',
        description: `Generated and exported ${dataset.filename} (${dataset.rows.length} rows)`,
        reference_id: dataset.filename,
      })
      void logAudit({
        actor: auth.user,
        event_category: 'DATA_EXPORT',
        action: 'DATA_EXPORTED',
        target_type: 'REPORT',
        target_id: dataset.filename,
        old_values: null,
        new_values: { filename: dataset.filename, dataset: targetTab, rowCount: dataset.rows.length },
        status: 'SUCCESS',
        correlation_id: correlationId,
      })
      return {
        exported: true,
        message: `Exported ${dataset.rows.length} row${dataset.rows.length === 1 ? '' : 's'} to CSV`,
      }
    },
  },
})
