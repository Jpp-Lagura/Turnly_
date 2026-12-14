import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AuthLoginForm from '~/components/auth/AuthLoginForm.vue'
import AuthSignupForm from '~/components/auth/AuthSignupForm.vue'
import AuthRoleSelector from '~/components/auth/AuthRoleSelector.vue'
import AuthCard from '~/components/auth/AuthCard.vue'
import { DEPARTMENTS } from '~/utils/auth-schemas'
import { useAuthStore } from '~/stores/auth'
import { routeState } from '../setup/nuxt-globals'

describe('Authentication UI components', () => {
  describe('AuthLoginForm', () => {
    it('renders inputs, toggles password visibility and reset help, displays validation errors, and emits form events', async () => {
      const form = reactive({ email: '', password: '', remember: false })
      const wrapper = mount(AuthLoginForm, {
        props: {
          form,
          errors: { email: ['Username or email is required.'], password: ['Password is required.'] },
          loading: false,
        },
      })

      expect(wrapper.find('#l-email-error').text()).toBe('Username or email is required.')
      expect(wrapper.find('#l-password-error').text()).toBe('Password is required.')
      expect(wrapper.find('#l-email').attributes('aria-invalid')).toBe('true')

      // Password Show / Hide toggle
      const pwInput = wrapper.find('#l-pw')
      expect(pwInput.attributes('type')).toBe('password')
      await wrapper.find('button.toggle').trigger('click')
      expect(pwInput.attributes('type')).toBe('text')
      expect(wrapper.find('button.toggle').text()).toBe('Hide')

      // Forgot password status banner toggle
      expect(wrapper.find('#login-reset-help').exists()).toBe(false)
      await wrapper.find('button.forgot-trigger').trigger('click')
      expect(wrapper.find('#login-reset-help').exists()).toBe(true)
      expect(wrapper.find('#login-reset-help').text()).toContain('support@turnly.com')

      // Input events emit clear(field) and update reactive form
      await wrapper.find('#l-email').setValue('mia@school.test')
      expect(form.email).toBe('mia@school.test')
      expect(wrapper.emitted('clear')?.[0]).toEqual(['email'])

      // Form submit & mode switch events
      await wrapper.find('form#loginForm').trigger('submit')
      expect(wrapper.emitted('submit')).toHaveLength(1)

      await wrapper.find('.switch button').trigger('click')
      expect(wrapper.emitted('switch-mode')?.[0]).toEqual(['signup'])

      // Loading state disables submit button
      await wrapper.setProps({ loading: true })
      const submitBtn = wrapper.find('#loginBtn')
      expect(submitBtn.attributes('disabled')).toBeDefined()
      expect(submitBtn.text()).toBe('Signing in…')
    })
  })

  describe('AuthRoleSelector and AuthSignupForm', () => {
    it('emits role changes and conditionally renders Student ID vs Instructor Department fields', async () => {
      const roleWrapper = mount(AuthRoleSelector, {
        props: { modelValue: 'student' },
      })
      await roleWrapper.find('#role-instructor').trigger('change')
      expect(roleWrapper.emitted('update:modelValue')?.[0]).toEqual(['instructor'])

      const form = reactive({
        name: '',
        studentId: '',
        department: '',
        email: '',
        password: '',
        terms: false,
      })
      const signupWrapper = mount(AuthSignupForm, {
        props: { role: 'student', form, errors: {}, loading: false },
      })

      expect(signupWrapper.find('#studentField').exists()).toBe(true)
      expect(signupWrapper.find('#instructorField').exists()).toBe(false)
      expect(signupWrapper.find('#signupBtn').text()).toBe('Create student account')

      await signupWrapper.setProps({ role: 'instructor' })
      expect(signupWrapper.find('#studentField').exists()).toBe(false)
      expect(signupWrapper.find('#instructorField').exists()).toBe(true)
      expect(signupWrapper.findAll('#s-dept option')).toHaveLength(DEPARTMENTS.length + 1)
      expect(signupWrapper.find('#signupBtn').text()).toBe('Create instructor account')
    })
  })

  describe('AuthCard integration (validation, tab switching, login & error banner)', () => {
    it('validates blank login inputs, clears field error on typing, and handles both successful and failed auth calls', async () => {
      routeState.query = {}
      const auth = useAuthStore()
      const loginSpy = vi.spyOn(auth, 'login')

      const wrapper = mount(AuthCard, {
        global: {
          components: { AuthLoginForm, AuthSignupForm, AuthRoleSelector },
        },
      })

      expect(wrapper.find('#title').text()).toBe('Welcome back')

      // Submitting empty form shows validation alert summary without calling API
      await wrapper.find('form#loginForm').trigger('submit')
      await flushPromises()

      const alertSummary = wrapper.find('.form-error-summary[role="alert"]')
      expect(alertSummary.exists()).toBe(true)
      expect(alertSummary.text()).toContain('Please fix 2 issues below:')
      expect(loginSpy).not.toHaveBeenCalled()

      // Typing into email clears the email validation error
      await wrapper.find('#l-email').setValue('mia@school.test')
      expect(wrapper.find('#l-email-error').exists()).toBe(false)

      // Rejected student login surfaces "Incorrect email or password" inside role="alert"
      loginSpy.mockRejectedValueOnce(new Error('Incorrect email or password'))
      await wrapper.find('#l-pw').setValue('wrong-pass')
      await wrapper.find('form#loginForm').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.form-error-summary[role="alert"]').text()).toBe('Incorrect email or password')
      expect(globalThis.navigateTo).not.toHaveBeenCalled()

      // Typing into password clears the server error banner immediately
      await wrapper.find('#l-pw').setValue('wrong-admin-pass')
      expect(wrapper.find('.form-error-summary[role="alert"]').exists()).toBe(false)

      // Rejected admin/instructor login surfaces "Unauthorized" inside role="alert"
      await wrapper.find('#l-email').setValue('admin')
      loginSpy.mockRejectedValueOnce({
        statusCode: 401,
        message: '[POST] "/api/auth/login": 401 Unauthorized',
        data: { message: 'Unauthorized' },
      })
      await wrapper.find('form#loginForm').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.form-error-summary[role="alert"]').text()).toBe('Unauthorized')
      expect(globalThis.navigateTo).not.toHaveBeenCalled()

      // Successful login redirects to role home route
      await wrapper.find('#l-email').setValue('mia@school.test')
      loginSpy.mockResolvedValueOnce({ id: 10, name: 'Mia Santos', role: 'student' })
      await wrapper.find('#l-pw').setValue('CorrectPass123')
      await wrapper.find('form#loginForm').trigger('submit')
      await flushPromises()

      expect(loginSpy).toHaveBeenLastCalledWith({
        email: 'mia@school.test',
        password: 'CorrectPass123',
        remember: false,
      })
      expect(globalThis.navigateTo).toHaveBeenCalledWith('/student/dashboard')
    })

    it('switches between login and signup tabs via click and ArrowRight keyboard navigation', async () => {
      const wrapper = mount(AuthCard, {
        global: {
          components: { AuthLoginForm, AuthSignupForm, AuthRoleSelector },
        },
      })

      await wrapper.find('#tabs').trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.find('#title').text()).toBe('Create your account')
      expect(wrapper.find('form#signupForm').exists()).toBe(true)

      await wrapper.find('#tab-login').trigger('click')
      expect(wrapper.find('#title').text()).toBe('Welcome back')
    })
  })
})
