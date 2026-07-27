import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginFormValues = z.infer<typeof loginSchema>

export const requestResetSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
})
export type RequestResetFormValues = z.infer<typeof requestResetSchema>

export const setPasswordSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type SetPasswordFormValues = z.infer<typeof setPasswordSchema>

export const signupSchema = z.object({
  orgName: z.string().min(1, 'Organisation name is required'),
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
export type SignupFormValues = z.infer<typeof signupSchema>
