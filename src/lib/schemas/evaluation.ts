import { z } from 'zod'

export const criterionSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(1000).optional(),
  weight: z.coerce.number().min(0, 'Weight cannot be negative').max(100, 'Weight cannot exceed 100'),
})

export const saveCriteriaSchema = z.object({
  criteria: z.array(criterionSchema).min(1, 'At least one criterion is required'),
})

export type CriterionFormValues = z.infer<typeof criterionSchema>
export type SaveCriteriaFormValues = z.infer<typeof saveCriteriaSchema>
