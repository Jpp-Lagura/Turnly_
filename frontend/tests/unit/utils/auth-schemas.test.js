import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  DEPARTMENTS,
  forgotPasswordSchema,
  isValidEmail,
  loginSchema,
  resetPasswordSchema,
  resolveAuthErrorMessage,
  signupSchema,
} from '~/utils/auth-schemas'

const fieldErrors = (result) => z.flattenError(result.error).fieldErrors

const validStudent = {
  role: 'student',
  name: 'Mia Santos',
  studentId: '261-01234',
  department: '',
  email: 'mia.santos@school.test',
  password: 'correct-horse',
  terms: true,
}

describe('auth-schemas', () => {
  describe('isValidEmail', () => {
    it.each(['user@school.edu', '  padded@school.edu  ', 'first.last+tag@sub.domain.org'])('accepts %p', (email) => {
      expect(isValidEmail(email)).toBe(true)
    })

    it.each(['', null, undefined, 'plainaddress', 'missing@tld', '@no-user.com', 'spaces in@mail.com'])('rejects %p', (email) => {
      expect(isValidEmail(email)).toBe(false)
    })
  })

  describe('loginSchema', () => {
    it('accepts a valid email/password pair and trims the identifier', () => {
      const result = loginSchema.safeParse({ email: '  mia@school.test ', password: 'x', remember: true })
      expect(result.success).toBe(true)
      expect(result.data.email).toBe('mia@school.test')
    })

    it('accepts the special "admin" username regardless of case', () => {
      expect(loginSchema.safeParse({ email: 'Admin', password: 'secret' }).success).toBe(true)
    })

    it('requires an identifier and password', () => {
      const result = loginSchema.safeParse({ email: '   ', password: '' })
      expect(result.success).toBe(false)
      const errors = fieldErrors(result)
      expect(errors.email).toContain('Username or email is required.')
      expect(errors.password).toEqual(['Password is required.'])
    })

    it('rejects identifiers that are neither an email nor "admin"', () => {
      const result = loginSchema.safeParse({ email: 'mia', password: 'secret' })
      expect(fieldErrors(result).email).toEqual(['Please enter a valid email address.'])
    })
  })

  describe('signupSchema', () => {
    it('accepts a complete student registration', () => {
      expect(signupSchema.safeParse(validStudent).success).toBe(true)
    })

    it('accepts an instructor with a department and no student id', () => {
      const result = signupSchema.safeParse({
        ...validStudent,
        role: 'instructor',
        studentId: '',
        department: DEPARTMENTS[0],
      })
      expect(result.success).toBe(true)
    })

    it('requires a student id for students only', () => {
      const student = signupSchema.safeParse({ ...validStudent, studentId: '   ' })
      expect(fieldErrors(student).studentId).toEqual(['Student ID is required.'])

      const instructor = signupSchema.safeParse({ ...validStudent, role: 'instructor', studentId: '', department: 'Business' })
      expect(instructor.success).toBe(true)
    })

    it('requires a department for instructors', () => {
      const result = signupSchema.safeParse({ ...validStudent, role: 'instructor', department: '' })
      expect(fieldErrors(result).department).toEqual(['Please select your department.'])
    })

    it('reports each invalid field with a user-facing message', () => {
      const result = signupSchema.safeParse({
        ...validStudent,
        name: 'A',
        email: 'not-an-email',
        password: 'short',
        terms: false,
      })
      const errors = fieldErrors(result)
      expect(errors.name).toEqual(['Full name must be at least 2 characters.'])
      expect(errors.email).toEqual(['Please enter a valid email address.'])
      expect(errors.password).toEqual(['Password must be at least 8 characters.'])
      expect(errors.terms).toEqual(['You must accept the Terms of Service.'])
    })

    it('rejects an email address typed into the name field', () => {
      const result = signupSchema.safeParse({ ...validStudent, name: 'mia@school.test' })
      expect(fieldErrors(result).name).toEqual(['Full name cannot be an email address.'])
    })

    it('rejects roles other than student or instructor (no self-service admin signup)', () => {
      expect(signupSchema.safeParse({ ...validStudent, role: 'admin' }).success).toBe(false)
    })

    it('accepts a password of exactly 8 characters (boundary)', () => {
      expect(signupSchema.safeParse({ ...validStudent, password: '12345678' }).success).toBe(true)
      expect(signupSchema.safeParse({ ...validStudent, password: '1234567' }).success).toBe(false)
    })
  })

  describe('resolveAuthErrorMessage', () => {
    it('extracts backend payload messages from ofetch 401/400 errors and strips raw HTTP wrappers', () => {
      expect(
        resolveAuthErrorMessage({
          statusCode: 401,
          message: '[POST] "/api/auth/login": 401 Unauthorized',
          data: { message: 'Unauthorized' },
        })
      ).toBe('Unauthorized')

      expect(
        resolveAuthErrorMessage({
          statusCode: 401,
          message: '[POST] "/api/auth/login": 401 Unauthorized',
          data: { message: 'Incorrect email or password' },
        })
      ).toBe('Incorrect email or password')

      expect(
        resolveAuthErrorMessage(
          {
            statusCode: 401,
            message: '[POST] "/api/auth/login": 401 Unauthorized',
          },
          'Incorrect email or password'
        )
      ).toBe('Incorrect email or password')

      expect(
        resolveAuthErrorMessage({
          data: { message: ['Email must be valid.', 'Password must be at least 8 characters.'] },
        })
      ).toBe('Email must be valid. Password must be at least 8 characters.')
    })
  })

  describe('forgotPasswordSchema and resetPasswordSchema', () => {
    it('validates forgot-password email and blocks the admin handle', () => {
      const ok = forgotPasswordSchema.safeParse({ email: '  mia@school.test  ' })
      expect(ok.success).toBe(true)
      expect(ok.data.email).toBe('mia@school.test')

      expect(fieldErrors(forgotPasswordSchema.safeParse({ email: '   ' })).email).toContain(
        'School email is required.'
      )
      expect(fieldErrors(forgotPasswordSchema.safeParse({ email: 'ADMIN' })).email).toEqual([
        'Administrator passwords cannot be reset through self-service recovery.',
      ])
      expect(fieldErrors(forgotPasswordSchema.safeParse({ email: 'not-an-email' })).email).toEqual([
        'Please enter a valid email address.',
      ])
    })

    it('validates reset-password token, 8-char minimum, and matching confirmation', () => {
      expect(
        resetPasswordSchema.safeParse({
          token: 'jwt-token',
          password: 'NewPassword123',
          confirmPassword: 'NewPassword123',
        }).success
      ).toBe(true)

      const invalid = resetPasswordSchema.safeParse({
        token: ' ',
        password: 'short',
        confirmPassword: 'different',
      })
      expect(invalid.success).toBe(false)
      const errors = fieldErrors(invalid)
      expect(errors.token).toEqual(['Reset token is required.'])
      expect(errors.password).toEqual(['Password must be at least 8 characters.'])
      expect(errors.confirmPassword).toEqual(['Passwords do not match.'])
    })
  })
})
