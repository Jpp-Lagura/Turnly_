import { reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AdminSidebar from '~/components/layout/AdminSidebar.vue'
import { useAuthStore } from '~/stores/auth'
import DashboardAssignmentsTable from '~/components/student/dashboard/DashboardAssignmentsTable.vue'
import UsersTableCard from '~/components/admin/users/UsersTableCard.vue'
import UsersModals from '~/components/admin/users/UsersModals.vue'
import ReportsTableCard from '~/components/admin/reports/ReportsTableCard.vue'
import AuditTableCard from '~/components/admin/audit/AuditTableCard.vue'
import TransactionsStatsGrid from '~/components/admin/transactions/TransactionsStatsGrid.vue'

describe('Data tables, admin modals, and loading/empty/error UI states', () => {
  describe('DashboardAssignmentsTable', () => {
    const tabs = [
      { key: 'all', label: 'All', count: 2 },
      { key: 'completed', label: 'Completed', count: 1 },
    ]
    const rows = [
      { id: 'a1', title: 'ERD Diagram', courseCode: 'IT202', dueDate: '2026-10-15T23:59:00Z', status: 'pending', grade: null, maxGrade: 100, submittedAt: null },
      { id: 'a2', title: 'SQL Lab', courseCode: 'IT202', dueDate: '2026-10-05T23:59:00Z', status: 'graded', grade: 94, maxGrade: 100, submittedAt: '2026-10-06T10:00:00Z' },
    ]

    it('renders rows, status badges, conditional Submit vs View buttons, Late indicator, and empty state', async () => {
      const wrapper = mount(DashboardAssignmentsTable, {
        props: {
          tabs,
          activeTab: 'all',
          filtered: rows,
          totalRows: 2,
          courseCount: 1,
          term: 'Fall 2026',
        },
      })

      expect(wrapper.findAll('tbody tr')).toHaveLength(2)
      expect(wrapper.text()).toContain('94 / 100')
      expect(wrapper.text()).toContain('2 assignments across 1 course · Fall 2026')

      await wrapper.find('button.btn-submit').trigger('click')
      expect(wrapper.emitted('submit')?.[0]?.[0].id).toBe('a1')

      await wrapper.find('button.btn-view').trigger('click')
      expect(wrapper.emitted('view')?.[0]?.[0].id).toBe('a2')

      await wrapper.find('select.filter-dropdown').setValue('completed')
      expect(wrapper.emitted('update:activeTab')?.[0]).toEqual(['completed'])

      // Completed tab reveals Submitted column and Late badge when submittedAt > dueDate
      await wrapper.setProps({ activeTab: 'completed', filtered: [rows[1]] })
      expect(wrapper.findAll('thead th')).toHaveLength(7)
      expect(wrapper.find('.late-tag').text()).toBe('Late')

      // Empty state row
      await wrapper.setProps({ filtered: [] })
      expect(wrapper.find('.empty-cell').text()).toBe('No assignments in this tab.')
    })
  })

  describe('UsersTableCard and UsersModals', () => {
    const sampleUsers = [
      { id: 1, name: 'Mia Santos', email: 'mia@school.test', role: 'Student', status: 'Active', avatar: 'MS', color: '#4f46e5', studentId: '261-01234' },
      { id: 2, name: 'Prof. Ada Reyes', email: 'ada@school.test', role: 'Instructor', status: 'Inactive', avatar: 'AR', color: '#0ea5e9', department: 'IT' },
    ]

    it('renders user directory, emits filter/search/page/row events, opens action menu, and shows empty state', async () => {
      const wrapper = mount(UsersTableCard, {
        props: {
          search: '',
          roleFilter: 'All',
          statusFilter: 'All',
          users: sampleUsers,
          totalFiltered: 12,
          page: 1,
          pageCount: 2,
          showingStart: 1,
          showingEnd: 2,
          openMenuId: 2,
          detailLabel: (u) => u.studentId || u.department || '—',
        },
      })

      expect(wrapper.findAll('tbody tr')).toHaveLength(2)
      expect(wrapper.text()).toContain('261-01234')
      expect(wrapper.find('.um-action-menu').text()).toContain('Assign courses')
      expect(wrapper.find('.um-action-menu').text()).toContain('Mark active')

      await wrapper.find('input[type="search"]').setValue('mia')
      expect(wrapper.emitted('update:search')?.[0]).toEqual(['mia'])

      await wrapper.find('select[aria-label="Filter by role"]').setValue('Instructor')
      expect(wrapper.emitted('update:roleFilter')?.[0]).toEqual(['Instructor'])

      await wrapper.find('button.um-edit-btn').trigger('click')
      expect(wrapper.emitted('edit')?.[0]?.[0].id).toBe(1)

      // Previous disabled on page 1, Next enabled and emits page 2
      const [prevBtn, , , nextBtn] = wrapper.findAll('.um-pagination button')
      expect(prevBtn.attributes('disabled')).toBeDefined()
      await nextBtn.trigger('click')
      expect(wrapper.emitted('update:page')?.[0]).toEqual([2])

      // Empty state
      await wrapper.setProps({ users: [], totalFiltered: 0, showingStart: 0, showingEnd: 0 })
      expect(wrapper.find('.um-empty').text()).toBe('No users match your filters.')
    })

    it('manages Add/Edit user form modal, role-specific fields, field error alerts, and Delete confirmation modal', async () => {
      const form = reactive({
        name: '',
        email: '',
        role: 'Student',
        status: 'Active',
        studentId: '',
        department: '',
      })

      const wrapper = mount(UsersModals, {
        props: {
          modalMode: 'add',
          form,
          errors: { name: 'Full name is required.', email: 'Valid email is required.' },
          saving: false,
          deleteTarget: null,
        },
      })

      expect(wrapper.find('#user-modal-title').text()).toBe('Add user')
      expect(wrapper.findAll('.um-field-err[role="alert"]')).toHaveLength(2)
      expect(wrapper.find('input[placeholder="e.g. 261-01234"]').exists()).toBe(true)

      form.role = 'Instructor'
      await wrapper.vm.$nextTick()
      expect(wrapper.find('input[placeholder="e.g. Information Technology"]').exists()).toBe(true)

      await wrapper.find('button.primary').trigger('click')
      expect(wrapper.emitted('saveUser')).toHaveLength(1)

      // Open Delete Confirmation modal
      const target = { id: 9, name: 'Old Account', email: 'old@school.test' }
      await wrapper.setProps({ modalMode: null, deleteTarget: target })
      expect(wrapper.find('#delete-user-title').text()).toBe('Delete user')
      expect(wrapper.text()).toContain('Old Account')

      await wrapper.find('button.danger').trigger('click')
      expect(wrapper.emitted('confirmRemove')?.[0]).toEqual([target])
    })
  })

  describe('ReportsTableCard', () => {
    const courseRows = [
      { id: 'c1', code: 'IT202', name: 'Database Systems', semester: 'Fall 2026', section: 'A', instructor: 'Prof. Reyes', enrolledCount: 30, assignmentCount: 4, completionPct: 80, avgScorePct: 88.5, pendingReviewCount: 3 },
      { id: 'c2', code: 'CS101', name: 'Intro to CS', semester: 'Fall 2026', section: 'B', instructor: 'Dr. Cruz', enrolledCount: 45, assignmentCount: 5, completionPct: 95, avgScorePct: null, pendingReviewCount: 0 },
    ]

    it('filters and sorts report rows, switches tabs, disables export while loading, and renders empty rows', async () => {
      const wrapper = mount(ReportsTableCard, {
        props: {
          activeTab: 'courses',
          courseRows,
          userRows: [],
          auditRows: [],
          loading: false,
        },
      })

      // Default sort is course code A-Z -> CS101 then IT202
      expect(wrapper.findAll('tbody tr strong').map((n) => n.text())).toContain('CS101')
      expect(wrapper.text()).toContain('No grades')
      expect(wrapper.text()).toContain('88.5%')

      // Filter by instructor name
      await wrapper.find('input[aria-label="Filter report table"]').setValue('reyes')
      expect(wrapper.findAll('tbody tr')).toHaveLength(1)
      expect(wrapper.text()).toContain('IT202')

      // Non-matching filter shows empty state row
      await wrapper.find('input[aria-label="Filter report table"]').setValue('nonexistent-course')
      expect(wrapper.find('.rep-empty-row').text()).toBe('No courses match your filters.')

      // Export button emits activeTab and disables while loading
      await wrapper.find('button.rep-tab-export').trigger('click')
      expect(wrapper.emitted('export')?.[0]).toEqual(['courses'])

      await wrapper.setProps({ loading: true })
      expect(wrapper.find('button.rep-tab-export').attributes('disabled')).toBeDefined()
    })
  })

  describe('AuditTableCard and TransactionsStatsGrid (loading, error, empty, and data states)', () => {
    const baseAuditProps = {
      search: '',
      actorFilter: 'ALL',
      categoryFilter: 'ALL',
      targetTypeFilter: 'ALL',
      actionFilter: 'ALL',
      statusFilter: 'ALL',
      dateFilter: 'all',
      actorOptions: [{ value: 'ALL', label: 'All actors' }],
      categoryOptions: [{ value: 'ALL', label: 'All categories' }],
      targetTypeOptions: [{ value: 'ALL', label: 'All targets' }],
      actionOptions: [{ value: 'ALL', label: 'All actions' }],
      statusOptions: [{ value: 'ALL', label: 'All statuses' }],
      dateOptions: [
        { value: 'all', label: 'All time' },
        { value: 'custom', label: 'Custom range' },
      ],
      hasActiveFilters: false,
      loading: true,
      error: '',
      totalRecords: 0,
      filteredCount: 0,
      paged: [],
      currentPage: 1,
      pageCount: 1,
      showingStart: 0,
      showingEnd: 0,
      recordStatusMap: {},
      formatDateTime: (v) => v,
      formatRelative: () => '2m ago',
      statusClass: (s) => `st-${s.toLowerCase()}`,
      roleClass: (r) => `role-${r.toLowerCase()}`,
      summarizeDiff: () => 'role: student → instructor',
    }

    it('transitions cleanly across loading, error (with retry), empty (with reset), and verified/mismatched data rows', async () => {
      const wrapper = mount(AuditTableCard, { props: baseAuditProps })

      // 1. Loading state
      expect(wrapper.find('.al-loading[role="status"]').exists()).toBe(true)
      expect(wrapper.findAll('.al-skeleton-row')).toHaveLength(5)

      // 2. Error state
      await wrapper.setProps({ loading: false, error: 'Failed to reach /api/audit_logs (503).' })
      const errBox = wrapper.find('.al-error[role="alert"]')
      expect(errBox.exists()).toBe(true)
      expect(errBox.text()).toContain('Unable to load audit logs')
      expect(errBox.text()).toContain('Failed to reach /api/audit_logs (503).')
      await errBox.find('button.al-retry-btn').trigger('click')
      expect(wrapper.emitted('retry')).toHaveLength(1)

      // 3. Empty state with active filters
      await wrapper.setProps({ error: '', totalRecords: 10, filteredCount: 0, hasActiveFilters: true })
      expect(wrapper.text()).toContain('No matching audit events')
      await wrapper.find('.al-state button.al-retry-btn').trigger('click')
      expect(wrapper.emitted('reset')).toHaveLength(1)

      // 4. Populated data state with hash verification chips and keyboard/click selection
      const entryOk = {
        id: 'AUD-0001',
        event_id: 'EVT-0001',
        timestamp: '2026-10-12T10:00:00Z',
        actor_id: '1',
        actor_username: 'Site Admin',
        actor_role: 'Admin',
        event_category: 'ACCESS_CONTROL',
        action: 'ROLE_UPDATED',
        target_type: 'USER',
        target_id: '22',
        status: 'SUCCESS',
      }
      const entryBad = { ...entryOk, id: 'AUD-0002', event_id: 'EVT-0002' }

      await wrapper.setProps({
        dateFilter: 'custom',
        filteredCount: 2,
        paged: [entryOk, entryBad],
        showingStart: 1,
        showingEnd: 2,
        recordStatusMap: {
          'AUD-0001': { status: 'verified', reason: 'OK' },
          'AUD-0002': { status: 'mismatch', reason: 'Tampered payload' },
        },
      })

      expect(wrapper.find('input[aria-label="Start date"]').exists()).toBe(true)
      expect(wrapper.find('.al-hash-chip.is-ok').text()).toContain('Hash OK')
      expect(wrapper.find('.al-hash-chip.is-bad').text()).toContain('Mismatch')

      const rows = wrapper.findAll('tbody tr.al-row')
      await rows[0].trigger('click')
      await rows[1].trigger('keydown.enter')
      expect(wrapper.emitted('select')?.[0]).toEqual([entryOk])
      expect(wrapper.emitted('select')?.[1]).toEqual([entryBad])
    })

    it('renders skeleton placeholders when TransactionsStatsGrid is loading and interactive metric buttons when loaded', async () => {
      const cards = [
        { key: 'total', label: 'Total Events', value: 148, note: 'Last 30 days', tone: 'indigo', icon: 'total', actionLabel: 'Show all', active: false, toggleable: true },
        { key: 'today', label: 'Today', value: 12, note: 'Active today', tone: 'green', icon: 'today', disabled: true },
      ]

      const wrapper = mount(TransactionsStatsGrid, {
        props: { cards, loading: true },
      })

      expect(wrapper.findAll('.tx-stat--skeleton')).toHaveLength(4)
      expect(wrapper.findAll('button.tx-stat--interactive')).toHaveLength(0)

      await wrapper.setProps({ loading: false })
      const buttons = wrapper.findAll('button.tx-stat--interactive')
      expect(buttons).toHaveLength(2)
      expect(buttons[1].attributes('disabled')).toBeDefined()

      await buttons[0].trigger('click')
      expect(wrapper.emitted('select-card')?.[0]).toEqual([cards[0]])
    })

    it('renders an SVG icon for every AdminSidebar navigation link including Department (/admin/departments)', () => {
      globalThis.$fetch = vi.fn().mockResolvedValue([])
      const auth = useAuthStore()
      auth.user = { id: 1, name: 'Site Admin', email: 'admin@turnly.com', role: 'admin' }

      const wrapper = mount(AdminSidebar, {
        global: {
          stubs: {
            LayoutTopbar: true,
            Icon: false,
          },
        },
      })

      const navLinks = wrapper.findAll('nav[aria-label="Administration workspace"] a')
      expect(navLinks.length).toBeGreaterThanOrEqual(8)

      const departmentLink = navLinks.find((link) => link.attributes('href') === '/admin/departments')
      expect(departmentLink).toBeDefined()
      expect(departmentLink.text()).toContain('Department')
      expect(departmentLink.find('svg').exists()).toBe(true)

      for (const link of navLinks) {
        expect(link.find('svg').exists()).toBe(true)
      }
    })
  })
})
