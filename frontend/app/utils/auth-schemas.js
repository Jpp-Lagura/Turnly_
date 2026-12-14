import { z } from 'zod'

export const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Engineering',
  'Business',
  'Education',
  'Sciences',
  'Arts and Humanities'
]

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const OFETCH_ERROR_PREFIX_RE = /^\[[A-Z]+\]\s+"[^"]+":\s+\d{3}\b/

export function isValidEmail(value) {
  return EMAIL_RE.test(String(value || '').trim())
}

export function resolveAuthErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const payloadMessage = error?.data?.message ?? error?.response?._data?.message
  if (Array.isArray(payloadMessage)) {
    const joined = payloadMessage.map((item) => String(item || '').trim()).filter(Boolean).join(' ')
    if (joined) return joined
  } else if (typeof payloadMessage === 'string' && payloadMessage.trim()) {
    return payloadMessage.trim()
  }

  const directMessage = typeof error?.message === 'string' ? error.message.trim() : ''
  if (directMessage && !OFETCH_ERROR_PREFIX_RE.test(directMessage)) {
    return directMessage
  }

  return fallback
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Username or email is required.')
    .refine(
      (val) => isValidEmail(val) || val.toLowerCase() === 'admin',
      'Please enter a valid email address.'
    ),
  password: z.string().min(1, 'Password is required.'),
  remember: z.boolean().optional()
})

export const signupSchema = z
  .object({
    role: z.enum(['student', 'instructor']),
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .refine((val) => !val.includes('@'), 'Full name cannot be an email address.'),
    studentId: z.string().optional(),
    department: z.string().optional(),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    terms: z.boolean().refine((value) => value === true, {
      message: 'You must accept the Terms of Service.'
    })
  })
  .superRefine((data, ctx) => {
    if (data.role === 'student' && !data.studentId?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['studentId'],
        message: 'Student ID is required.'
      })
    }

    if (data.role === 'instructor' && !data.department?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['department'],
        message: 'Please select your department.'
      })
    }
  })
