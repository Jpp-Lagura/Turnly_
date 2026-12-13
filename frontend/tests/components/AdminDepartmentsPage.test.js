import { Suspense, defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/utils/api', () => ({ apiFetch: vi.fn() }))

import { apiFetch } from '~/utils/api'
import DepartmentsPage from '~/pages/admin/departments.vue'

globalThis.definePageMeta = vi.fn()

const faculty = [{ id: 8, userId: 3, name: 'Ada Reyes', department: '' }]

function mockApi(overrides = {}) {
  apiFetch.mockImplementation(async (resource, options = {}) => {
    if (options.method === 'POST' && resource === 'departments') {
      return { departmentId: 2, ...options.body }
    }
    if (options.method === 'PATCH') return { id: 3, ...options.body }
    if (resource === 'departments') {
      return overrides.departments ?? [
        { departmentId: 1, departmentName: 'Computer Science', code: 'CS' },
      ]
    }
    if (resource === 'faculty') return overrides.faculty ?? faculty
    if (resource === 'courses') return []
    throw new Error(`Unexpected apiFetch call: ${resource}`)
  })
}

async function mountDepartmentsPage() {
  const Wrapper = defineComponent({
    setup: () => () => h(Suspense, null, {
      default: h(DepartmentsPage),
      fallback: h('div', 'Loading...'),
    }),
  })
  const wrapper = mount(Wrapper)
  await flushPromises()
  await nextTick()
  return wrapper
}

describe('Admin departments page buttons', () => {
  beforeEach(() => {
    apiFetch.mockReset()
    mockApi()
  })

  it('opens the assign-instructor modal when the row Assign button is clicked', async () => {
    const wrapper = await mountDepartmentsPage()

    const assignButton = wrapper.find('.dept-assign-button')
    expect(assignButton.exists()).toBe(true)
    await assignButton.trigger('click')
    await nextTick()

    expect(wrapper.find('#assign-department-instructor').exists()).toBe(true)
    expect(wrapper.text()).toContain('Assign Instructor')
    expect(wrapper.text()).toContain('Computer Science')
  })

  it('submits the selected instructor when creating a department', async () => {
    const wrapper = await mountDepartmentsPage()

    const createButton = wrapper
      .findAll('button.dept-button-primary')
      .find((button) => button.text().includes('Create Department'))
    expect(createButton).toBeDefined()
    await createButton.trigger('click')
    await nextTick()

    await wrapper.find('#department-name').setValue('Data Science')
    await wrapper.find('#department-instructor').setValue('3')
    await wrapper.find('.dept-modal form').trigger('submit')
    await flushPromises()

    expect(apiFetch).toHaveBeenCalledWith('departments', {
      method: 'POST',
      body: { departmentName: 'Data Science' },
    })
    expect(apiFetch).toHaveBeenCalledWith('users/3', {
      method: 'PATCH',
      body: { department: 'Data Science' },
    })
    expect(wrapper.text()).toContain('Data Science created and Ada Reyes assigned')
  })
})
