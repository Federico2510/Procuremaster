import { z } from 'zod'

export const vendorSignupSchema = z
  .object({
    fullName: z.string().min(1, 'Full name is required'),
    companyName: z.string().min(1, 'Company name is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type VendorSignupValues = z.infer<typeof vendorSignupSchema>

export const vendorLoginSchema = z.object({
  password: z.string().min(1, 'Password is required'),
})
export type VendorLoginValues = z.infer<typeof vendorLoginSchema>
