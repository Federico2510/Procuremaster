import { z } from 'zod'

export const requirementPrioritySchema = z.enum(['low', 'medium', 'high', 'critical'])

export const requirementSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().min(1, 'Description is required'),
  department: z.string().min(1, 'Department is required'),
  budgetEstimate: z.coerce.number().positive().optional(),
  requiredBy: z.string().optional(),
  priority: requirementPrioritySchema,
  status: z.enum(['draft', 'submitted']),
})

export type RequirementFormValues = z.infer<typeof requirementSchema>

export const updateRequirementSchema = requirementSchema.partial()
export type UpdateRequirementFormValues = z.infer<typeof updateRequirementSchema>
