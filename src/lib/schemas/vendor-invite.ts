import { z } from 'zod'

export const vendorInviteSchema = z.object({
  email: z.string().min(1, 'Vendor email is required').email('Enter a valid email address'),
  companyName: z.string().min(1, 'Vendor company name is required'),
  personalMessage: z.string().optional(),
})
export type VendorInviteFormValues = z.infer<typeof vendorInviteSchema>
