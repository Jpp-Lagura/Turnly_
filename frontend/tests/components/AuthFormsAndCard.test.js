import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AuthLoginForm from '~/components/auth/AuthLoginForm.vue'
import AuthForgotPassword from '~/components/auth/AuthForgotPassword.vue'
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

      // Forgot password button switches AuthCard mode to 'forgot'
      await wrapper.find('button.forgot-trigger').trigger('click')
      expect(wrapper.emitted('switch-mode')?.[0]).toEqual(['forgot'])

      // Input events emit clear(field) and update reactive form
      await wrapper.find('#l-email').setValue('mia@school.test')
      expect(form.email).toBe('mia@school.test')
      expect(wrapper.emitted('clear')?.[0]).toEqual(['email'])

      // Form submit & signup mode switch events
      await wrapper.find('form#loginForm').trigger('submit')
      expect(wrapper.emitted('submit')).toHaveLength(1)

      await wrapper.find('.switch button').trigger('click')
      expect(wrapper.emitted('switch-mode')?.[1]).toEqual(['signup'])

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
          components: { AuthLoginForm, AuthForgotPassword, AuthSignupForm, AuthRoleSelector },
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
          components: { AuthLoginForm, AuthForgotPassword, AuthSignupForm, AuthRoleSelector },
        },
      })

      await wrapper.find('#tabs').trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.find('#title').text()).toBe('Create your account')
      expect(wrapper.find('form#signupForm').exists()).toBe(true)

      await wrapper.find('#tab-login').trigger('click')
      expect(wrapper.find('#title').text()).toBe('Welcome back')
    })

    it('completes the two-step forgot password flow from login email prefill through token reset and back to login', async () => {
      routeState.query = {}
      const auth = useAuthStore()
      const requestSpy = vi.spyOn(auth, 'requestPasswordReset').mockResolvedValueOnce({
        email: 'mia@school.test',
        resetToken: 'reset-token-xyz',
        expiresInMinutes: 15,
        message: 'Reset token generated.',
      })
      const resetSpy = vi.spyOn(auth, 'resetPassword').mockResolvedValueOnce({
        email: 'mia@school.test',
        message: 'Password updated.',
      })

      const wrapper = mount(AuthCard, {
        global: {
          components: {
            AuthLoginForm,
            AuthForgotPassword,
            AuthSignupForm,
            AuthRoleSelector,
          },
        },
      })

      // Type email on login screen, then click "Forgot password?" -> pre-fills #f-email
      await wrapper.find('#l-email').setValue('mia@school.test')
      await wrapper.find('button.forgot-trigger').trigger('click')

      expect(wrapper.find('#title').text()).toBe('Forgot password?')
      expect(wrapper.find('#tabs').exists()).toBe(false)
      expect(wrapper.find('#f-email').element.value).toBe('mia@school.test')

      // Request reset token -> advances to Step 2 ('Set a new password')
      await wrapper.find('form#forgotPasswordForm').trigger('submit')
      await flushPromises()

      expect(requestSpy).toHaveBeenCalledWith({ email: 'mia@school.test' })
      expect(wrapper.find('#title').text()).toBe('Set a new password')
      expect(wrapper.find('.reset-token-banner').text()).toContain('mia@school.test')

      // Mismatched confirmation password triggers client validation without calling backend
      await wrapper.find('#f-pw').setValue('NewPassword123')
      await wrapper.find('#f-confirm').setValue('Mismatch123')
      await wrapper.find('form#forgotPasswordForm').trigger('submit')
      await flushPromises()

      expect(wrapper.find('#f-confirm-error').text()).toBe('Passwords do not match.')
      expect(resetSpy).not.toHaveBeenCalled()

      // Matching password completes reset and transitions to 'All set!' confirmation
      await wrapper.find('#f-confirm').setValue('NewPassword123')
      await wrapper.find('form#forgotPasswordForm').trigger('submit')
      await flushPromises()

      expect(resetSpy).toHaveBeenCalledWith({
        email: 'mia@school.test',
        token: 'reset-token-xyz',
        password: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      })
      expect(wrapper.find('#title').text()).toBe('All set!')
      expect(wrapper.find('#forgotSuccess').exists()).toBe(true)

      // Returning to login keeps email pre-filled so the user can sign in right away
      await wrapper.find('#backToLoginBtn').trigger('click')
      expect(wrapper.find('#title').text()).toBe('Welcome back')
      expect(wrapper.find('#l-email').element.value).toBe('mia@school.test')
    })
  })
})
