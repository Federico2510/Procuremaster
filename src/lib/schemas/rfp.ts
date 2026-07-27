import { z } from 'zod'

export const rfpSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().min(1, 'Description is required'),
    department: z.string().min(1, 'Department is required'),
    budgetMin: z.coerce.number().min(0).optional(),
    budgetMax: z.coerce.number().min(0).optional(),
    submissionDeadline: z.string().min(1, 'Submission deadline is required'),
  })
  .refine((data) => !data.budgetMin || !data.budgetMax || data.budgetMin <= data.budgetMax, {
    message: 'Minimum budget must be less than or equal to maximum budget',
    path: ['budgetMax'],
  })
export type RFPFormValues = z.infer<typeof rfpSchema>

export const rfpStatusSchema = z.enum([
  'requirements_received',
  'rfp_created',
  'vendors_invited',
  'submissions_in',
  'under_evaluation',
  'shortlisted',
  'approval_pending',
  'contracted',
  'archived',
])
export type RFPStatus = z.infer<typeof rfpStatusSchema>

export const updateRfpSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  department: z.string().min(1).optional(),
  budgetMin: z.coerce.number().min(0).optional(),
  budgetMax: z.coerce.number().min(0).optional(),
  submissionDeadline: z.string().optional(),
  status: rfpStatusSchema.optional(),
})
export type UpdateRFPFormValues = z.infer<typeof updateRfpSchema>
