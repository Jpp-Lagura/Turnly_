import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import RubricGrader from '~/components/instructor/RubricGrader.vue'
import AssignmentsModals from '~/components/instructor/assignments/AssignmentsModals.vue'
import CoursesModals from '~/components/instructor/courses/CoursesModals.vue'
import CoursesRosterCard from '~/components/instructor/courses/CoursesRosterCard.vue'
import GradebookTableCard from '~/components/instructor/gradebook/GradebookTableCard.vue'
import GradebookViewGradeModal from '~/components/instructor/gradebook/GradebookViewGradeModal.vue'
import { buildStarterRubric } from '~/utils/rubrics'

const sampleRubricRows = [
  { criterionId: 'c1', courseOutcome: 'CO1: Modeling', criterion: 'ERD Accuracy', description: 'Entities & keys', maxScore: 40, score: '' },
  { criterionId: 'c2', courseOutcome: 'CO2: SQL', criterion: 'Query Execution', description: 'Joins & indexes', maxScore: 60, score: '' },
]

describe('RubricGrader and instructor AssignmentsModals components', () => {
  describe('RubricGrader', () => {
    it('renders criteria, CO short tags, emits score updates, and supports readonly display', async () => {
      const wrapper = mount(RubricGrader, {
        props: {
          modelValue: sampleRubricRows,
          title: 'Midterm Rubric',
          readonly: false,
        },
      })

      expect(wrapper.text()).toContain('Midterm Rubric')
      expect(wrapper.text()).toContain('2 criteria · 100 pts')
      expect(wrapper.text()).toContain('— / 100')
      expect(wrapper.findAll('.tl-co-tag').map((n) => n.text())).toEqual(['CO1', 'CO2'])

      const inputs = wrapper.findAll('input.tl-input')
      expect(inputs).toHaveLength(2)

      await inputs[0].setValue('36')
      const firstEmit = wrapper.emitted('update:modelValue')?.[0]?.[0]
      expect(firstEmit[0].score).toBe(36)

      // Re-pass updated rows to verify live total calculation and readonly rendering
      await wrapper.setProps({
        modelValue: [
          { ...sampleRubricRows[0], score: 36 },
          { ...sampleRubricRows[1], score: 54 },
        ],
        readonly: true,
      })

      expect(wrapper.findAll('input.tl-input')).toHaveLength(0)
      expect(wrapper.find('.tl-rubric-total').text()).toContain('90 / 100')
    })
  })

  describe('AssignmentsModals', () => {
    function createMockStore() {
      return {
        closeModal: vi.fn(),
        createAssignment: vi.fn(),
        updateAssignment: vi.fn(),
        togglePublish: vi.fn(),
        saveDraft: vi.fn(),
        publishGrade: vi.fn(),
      }
    }

    it(' stays closed when modal is null and opens in create mode with a 100-pt starter rubric', async () => {
      const store = createMockStore()
      const wrapper = mount(AssignmentsModals, {
        props: {
          modal: null,
          modalAssignment: null,
          modalSubs: [],
          course: { id: 'c1', code: 'IT202' },
          counts: { all: 0, published: 0, draft: 0 },
          store,
        },
        global: { components: { InstructorRubricGrader: RubricGrader } },
      })

      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)

      await wrapper.setProps({ modal: { type: 'create' } })
      await nextTick()

      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('Create assignment & rubric')
      expect(wrapper.find('#f-pts').element.value).toBe('100')
      expect(wrapper.findAll('.tl-rubric-row')).toHaveLength(3)
    })

    it('adds and removes rubric criteria, displays validation errors from store, and submits draft vs published', async () => {
      const store = createMockStore()
      const wrapper = mount(AssignmentsModals, {
        props: {
          modal: null,
          modalAssignment: null,
          modalSubs: [],
          course: { id: 'c1', code: 'IT202' },
          counts: { all: 0, published: 0, draft: 0 },
          store,
        },
        global: { components: { InstructorRubricGrader: RubricGrader } },
      })

      await wrapper.setProps({ modal: { type: 'create' } })
      await nextTick()

      // Add a 4th criterion (+20 pts -> 120 pts total)
      const addBtn = wrapper.findAll('button').find((b) => b.text().includes('Add criterion'))
      await addBtn.trigger('click')
      expect(wrapper.findAll('.tl-rubric-row')).toHaveLength(4)
      expect(wrapper.find('#f-pts').element.value).toBe('120')

      // Remove the 4th criterion -> back to 100 pts
      const removeBtns = wrapper.findAll('button.tl-rubric-remove')
      await removeBtns[3].trigger('click')
      expect(wrapper.findAll('.tl-rubric-row')).toHaveLength(3)
      expect(wrapper.find('#f-pts').element.value).toBe('100')

      // Store validation error surfaces inside role="alert"
      store.createAssignment.mockReturnValueOnce({ ok: false, error: 'Add a title and a due date.' })
      await wrapper.find('form').trigger('submit')
      expect(wrapper.find('.tl-error[role="alert"]').text()).toBe('Add a title and a due date.')

      // Valid draft submission vs Publish button click
      store.createAssignment.mockReturnValue({ ok: true })
      await wrapper.find('#f-title').setValue('Normalized Schema Project')
      await wrapper.find('form').trigger('submit')
      expect(store.createAssignment).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: 'Normalized Schema Project', points: 100 }),
        false
      )

      const publishBtn = wrapper.findAll('button').find((b) => b.text() === 'Publish')
      await publishBtn.trigger('click')
      expect(store.createAssignment).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: 'Normalized Schema Project', points: 100 }),
        true
      )

      // Backdrop click closes modal
      await wrapper.find('.tl-overlay').trigger('click')
      expect(store.closeModal).toHaveBeenCalled()
    })

    it('populates existing assignment data in edit mode and wires togglePublish', async () => {
      const store = createMockStore()
      const existing = {
        id: 'a-7',
        title: 'SQL Lab 1',
        dueAt: '2026-11-01T23:59',
        description: 'Write SELECT queries',
        points: 100,
        published: true,
        rubric: buildStarterRubric(100),
      }
      const wrapper = mount(AssignmentsModals, {
        props: {
          modal: null,
          modalAssignment: existing,
          modalSubs: [],
          course: { id: 'c1', code: 'IT202' },
          counts: { all: 1, published: 1, draft: 0 },
          store,
        },
        global: { components: { InstructorRubricGrader: RubricGrader } },
      })

      await wrapper.setProps({ modal: { type: 'edit', id: 'a-7' } })
      await nextTick()

      expect(wrapper.text()).toContain('Edit assignment & rubric')
      expect(wrapper.find('#f-title').element.value).toBe('SQL Lab 1')

      await wrapper.find('button.tl-link').trigger('click')
      expect(store.togglePublish).toHaveBeenCalledWith('a-7')
    })
  })

  describe('GradebookTableCard and GradebookViewGradeModal', () => {
    const sampleAssignment = {
      id: 'a-db',
      title: 'Database Design Activity',
      points: 200,
      courseWeightPercentage: 20,
      rubric: [
        { id: 'r1', category: 'Database Structures', courseOutcome: 'CO 1', criterion: 'Identification of Entities and Attributes', description: 'Entities & attributes', maxScore: 30, weightPercentage: 30 },
        { id: 'r2', category: 'Database Structures', courseOutcome: 'CO 2', criterion: 'Primary Keys, Foreign Keys, and Relationships', description: 'Keys & relationships', maxScore: 40, weightPercentage: 40 },
        { id: 'r3', category: 'Database Structures', courseOutcome: 'CO 3', criterion: 'ERD Clarity and Organization', description: 'ERD readability', maxScore: 30, weightPercentage: 30 },
        { id: 'r4', category: 'Accuracy', courseOutcome: 'CO 1', criterion: 'Accuracy of Information', description: 'Reliable info', maxScore: 20, weightPercentage: 40 },
        { id: 'r5', category: 'Accuracy', courseOutcome: 'CO 2', criterion: 'Correct Application of Concepts', description: 'Applies principles', maxScore: 20, weightPercentage: 30 },
        { id: 'r6', category: 'Accuracy', courseOutcome: 'CO 3', criterion: 'Completeness and Consistency', description: 'Complete info', maxScore: 20, weightPercentage: 30 },
        { id: 'r7', category: 'Presentation', courseOutcome: 'CO 3', criterion: 'Organization and Structure', description: 'Logical ideas', maxScore: 20, weightPercentage: 50 },
        { id: 'r8', category: 'Presentation', courseOutcome: 'CO 3', criterion: 'Visual Design and Clarity', description: 'Formatting & layout', maxScore: 20, weightPercentage: 50 },
      ],
    }

    const marioRow = {
      id: 'gb-1',
      studentId: 1,
      name: 'Mario Dela Cruz',
      section: 'Section A',
      statusLabel: 'Published',
      statusPill: 'tl-pill-green',
      coursePct: '73%',
      scores: {
        'a-db': {
          submissionId: 42,
          fileName: 'Mario-Dela-Cruz-DatabaseDesignActivity.pdf',
          submittedAt: '2026-12-05T23:52:00',
          status: 'graded',
          score: 145,
          draftScore: null,
          remarks: 'The submission demonstrates weaknesses in accuracy and consistency',
          feedback: 'Review the correctness of the database information.',
          rubricRows: [
            { criterionId: 'r1', score: 27 },
            { criterionId: 'r2', score: 32 },
            { criterionId: 'r3', score: 24 },
            { criterionId: 'r4', score: 10 },
            { criterionId: 'r5', score: 11 },
            { criterionId: 'r6', score: 12 },
            { criterionId: 'r7', score: 15 },
            { criterionId: 'r8', score: 14 },
          ],
        },
      },
    }

    it('renders View grade alongside Edit in GradebookTableCard and emits view-grade and edit-row', async () => {
      const wrapper = mount(GradebookTableCard, {
        props: {
          course: { id: 1, code: 'IT202', title: 'Database Systems' },
          assignments: [sampleAssignment],
          displayedAssignments: [sampleAssignment],
          totalPoints: 200,
          rows: [marioRow],
          totalStudents: 1,
          selectedId: 'gb-1',
          search: '',
          statusFilter: 'all',
          assignmentFilter: 'all',
          statusMenuOpen: false,
          assignmentMenuOpen: false,
        },
      })

      const viewBtn = wrapper.find('button.tl-gb-view-btn')
      expect(viewBtn.exists()).toBe(true)
      expect(viewBtn.text()).toBe('View grade')

      await viewBtn.trigger('click')
      expect(wrapper.emitted('view-grade')?.[0]).toEqual([marioRow])

      const editBtn = wrapper.findAll('.tl-gb-actions button').find((b) => b.text() === 'Edit')
      await editBtn.trigger('click')
      expect(wrapper.emitted('edit-row')?.[0]).toEqual([marioRow])
    })

    it('displays normalized CO weights, performance levels, CO cards, and emits update-grade in GradebookViewGradeModal', async () => {
      const wrapper = mount(GradebookViewGradeModal, {
        props: {
          open: true,
          record: marioRow,
          course: { id: 1, code: 'IT202', title: 'Database Systems' },
          assignments: [sampleAssignment],
          initialAssignmentId: 'a-db',
          saving: false,
        },
      })

      expect(wrapper.text()).toContain('Mario Dela Cruz')
      expect(wrapper.text()).toContain('Database Design Activity')
      expect(wrapper.text()).toContain('Mario-Dela-Cruz-DatabaseDesignActivity.pdf')
      expect(wrapper.text()).toContain('Graded')
      expect(wrapper.text()).toContain('145.00 / 200.00')
      expect(wrapper.text()).toContain('69.3%')
      expect(wrapper.text()).toContain('13.87 / 20.00')
      expect(wrapper.text()).toContain('Excellent')
      expect(wrapper.text()).toContain('Proficient')
      expect(wrapper.text()).toContain('Developing')
      expect(wrapper.text()).toContain('Needs Improvement')

      const headerBtns = wrapper.findAll('.vg-outline-btn')
      await headerBtns[0].trigger('click')
      expect(wrapper.emitted('view-submission')).toHaveLength(1)
      await headerBtns[1].trigger('click')
      expect(wrapper.emitted('download-submission')).toHaveLength(1)

      await wrapper.find('#vg-remarks-input').setValue('Updated remarks')
      await wrapper.find('button.vg-update-btn').trigger('click')
      expect(wrapper.emitted('update-grade')?.[0]?.[0]).toMatchObject({
        recordId: 'gb-1',
        assignmentId: 'a-db',
        remarks: 'Updated remarks',
      })
    })
  })

  describe('CoursesRosterCard and CoursesModals (assigning students to active course)', () => {
    it('opens roster modal for selected course, switches target course, and assigns student in one click', async () => {
      const courseA = { id: 1, code: 'IT202', title: 'Database Systems', term: 'Spring 2027', section: 'Section A', students: 0, archived: false }
      const courseB = { id: 2, code: 'IT110', title: 'Web Technologies', term: 'Spring 2027', section: 'Section A', students: 0, archived: false }
      const jpp = { id: 5, userId: 12, name: 'Jpp Lagura', studentId: 'DEMO-STUDENT-001', department: 'General', email: 'johnpaul.lagura@carsu.edu.ph' }

      const rosterCard = mount(CoursesRosterCard, {
        props: {
          selectedCourse: courseB,
          awaiting: 0,
          search: '',
          rosterRows: [],
          statusMap: { 'not-submitted': ['Not submitted', 'tl-pill-dark'] },
        },
      })

      await rosterCard.find('button.tl-btn-dark').trigger('click')
      expect(rosterCard.emitted('open-modal')?.[0]).toEqual(['roster', 2])

      const mockStore = {
        activeCourses: [courseA, courseB],
        selectedCourseId: 2,
        unenrolledStudents: [jpp],
        assignError: '',
        assigning: false,
        load: vi.fn().mockResolvedValue(undefined),
        selectCourse: vi.fn(),
        addStudent: vi.fn().mockReturnValue(true),
        removeStudent: vi.fn(),
        closeModal: vi.fn(),
      }

      const modalWrapper = mount(CoursesModals, {
        props: {
          modal: { type: 'roster', id: 2 },
          selectedCourse: courseB,
          modalCourse: null,
          modalAssignment: null,
          modalStudent: null,
          courseStudents: [],
          statusMap: { 'not-submitted': ['Not submitted', 'tl-pill-dark'] },
          store: mockStore,
        },
      })

      expect(modalWrapper.text()).toContain('Assign Students to Web Technologies')
      expect(modalWrapper.find('#tl-target-course-select').exists()).toBe(true)

      // One-click + Assign directly calls store.addStudent(student)
      await modalWrapper.find('button.tl-suggest-add').trigger('click')
      expect(mockStore.addStudent).toHaveBeenCalledWith(jpp)

      // Target course dropdown switches selected active course
      await modalWrapper.find('#tl-target-course-select').setValue('1')
      expect(mockStore.selectCourse).toHaveBeenCalledWith('1')
    })
  })
})
