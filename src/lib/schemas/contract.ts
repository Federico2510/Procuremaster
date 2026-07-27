import { z } from 'zod'

export const updateContractSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  value: z.coerce.number().nonnegative().optional(),
  currency: z.string().length(3).optional(),
  paymentTerms: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  alertDays: z.coerce.number().int().min(0).max(365).optional(),
  documentPath: z.string().optional(),
})

export type UpdateContractFormValues = z.infer<typeof updateContractSchema>

export const terminateContractSchema = z.object({
  reason: z.string().min(1, 'A termination reason is required'),
})

export type TerminateContractFormValues = z.infer<typeof terminateContractSchema>
