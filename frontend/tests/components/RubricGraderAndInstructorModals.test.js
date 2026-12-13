import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import RubricGrader from '~/components/instructor/RubricGrader.vue'
import AssignmentsModals from '~/components/instructor/assignments/AssignmentsModals.vue'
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
})
