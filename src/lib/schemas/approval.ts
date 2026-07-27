import { z } from 'zod'

export const createApprovalSchema = z.object({
  rfpId: z.string().uuid(),
  vendorAccountId: z.string().uuid(),
})

export type CreateApprovalFormValues = z.infer<typeof createApprovalSchema>

export const rejectionReasonSchema = z.enum([
  'budget_concerns',
  'compliance_risk',
  'insufficient_information',
  'other',
])

export const decideApprovalSchema = z.discriminatedUnion('decision', [
  z.object({
    decision: z.literal('approved'),
    comment: z.string().min(1, 'A comment is required'),
  }),
  z.object({
    decision: z.literal('rejected'),
    comment: z.string().min(1, 'A comment is required'),
    rejectionReason: rejectionReasonSchema,
  }),
])

export type DecideApprovalFormValues = z.infer<typeof decideApprovalSchema>
