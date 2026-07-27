'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { vendorInviteSchema, type VendorInviteFormValues } from '@/lib/schemas/vendor-invite'
import { useInviteVendor } from '@/lib/queries/rfps'

export function InviteVendorModal({
  rfpId,
  open,
  onOpenChange,
}: {
  rfpId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const inviteVendor = useInviteVendor(rfpId)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<VendorInviteFormValues>({ resolver: zodResolver(vendorInviteSchema) })

  async function onSubmit(values: VendorInviteFormValues) {
    try {
      await inviteVendor.mutateAsync(values)
      toast.success(`Invite sent to ${values.email}`)
      reset()
      onOpenChange(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send invite'
      if (message.includes('already been invited')) {
        setError('email', { message })
      } else {
        toast.error(message)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Vendor</DialogTitle>
          <DialogDescription>Send a secure invite link for this RFP.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div>
            <Label htmlFor="companyName">
              Vendor Company Name<span className="text-destructive">*</span>
            </Label>
            <Input id="companyName" className="mt-1.5" {...register('companyName')} />
            {errors.companyName && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.companyName.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="email">
              Vendor Email<span className="text-destructive">*</span>
            </Label>
            <Input id="email" type="email" className="mt-1.5" {...register('email')} />
            {errors.email && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="personalMessage">Personal Message (optional)</Label>
            <Textarea id="personalMessage" className="mt-1.5" {...register('personalMessage')} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={inviteVendor.isPending}>
              {inviteVendor.isPending && <Loader2 className="size-4 animate-spin" />}
              Send Invite
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
