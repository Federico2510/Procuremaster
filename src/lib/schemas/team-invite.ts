import { z } from 'zod'

export const invitableRoleSchema = z.enum(['department_head', 'finance_approver'])

export const teamInviteSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  role: invitableRoleSchema,
})
export type TeamInviteValues = z.infer<typeof teamInviteSchema>

export const teamInviteBatchSchema = z.object({
  invites: z.array(teamInviteSchema).min(1).max(10),
})
export type TeamInviteBatchValues = z.infer<typeof teamInviteBatchSchema>
