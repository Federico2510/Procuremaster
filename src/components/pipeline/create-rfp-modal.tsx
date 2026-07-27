'use client'

import { useEffect } from 'react'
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
import { rfpSchema, type RFPFormValues } from '@/lib/schemas/rfp'
import { useCreateRfp, useUpdateRfp } from '@/lib/queries/rfps'
import type { Tables } from '@/types'

const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'Finance', 'Operations', 'HR', 'Legal', 'IT']

type CreateRfpModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingRfp?: Tables<'rfps'>
}

export function CreateRfpModal({ open, onOpenChange, existingRfp }: CreateRfpModalProps) {
  const isEditMode = !!existingRfp
  const createRfp = useCreateRfp()
  const updateRfp = useUpdateRfp(existingRfp?.id ?? '')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RFPFormValues>({ resolver: zodResolver(rfpSchema) })

  useEffect(() => {
    if (existingRfp && open) {
      reset({
        title: existingRfp.title,
        description: existingRfp.description,
        department: existingRfp.department,
        ...(existingRfp.budget_min !== null ? { budgetMin: existingRfp.budget_min } : {}),
        ...(existingRfp.budget_max !== null ? { budgetMax: existingRfp.budget_max } : {}),
        submissionDeadline: existingRfp.submission_deadline
          ? existingRfp.submission_deadline.slice(0, 10)
          : '',
      })
    } else if (!existingRfp && open) {
      reset({})
    }
  }, [existingRfp, open, reset])

  async function onSubmit(values: RFPFormValues) {
    try {
      if (isEditMode) {
        await updateRfp.mutateAsync(values)
        toast.success('RFP updated')
      } else {
        await createRfp.mutateAsync(values)
        toast.success('RFP created successfully')
      }
      reset()
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save RFP')
    }
  }

  const isPending = isEditMode ? updateRfp.isPending : createRfp.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit RFP' : 'Create RFP'}</DialogTitle>
          <DialogDescription>
            {isEditMode ? 'Update the details of this RFP.' : 'Start a new procurement request for proposal.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div>
            <Label htmlFor="title">
              RFP Title<span className="text-destructive">*</span>
            </Label>
            <Input id="title" className="mt-1.5" {...register('title')} />
            {errors.title && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.title.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="description">
              Description<span className="text-destructive">*</span>
            </Label>
            <Textarea id="description" className="mt-1.5" {...register('description')} />
            {errors.description && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="department">
              Department<span className="text-destructive">*</span>
            </Label>
            <select
              id="department"
              className="mt-1.5 h-10 w-full rounded border border-input bg-background px-3 text-sm text-foreground"
              {...register('department')}
              defaultValue=""
            >
              <option value="" disabled>
                Select a department
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {errors.department && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.department.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="budgetMin">Budget Min</Label>
              <Input
                id="budgetMin"
                type="number"
                className="mt-1.5"
                {...register('budgetMin', {
                  setValueAs: (v) => (v === '' ? undefined : Number(v)),
                })}
              />
            </div>
            <div>
              <Label htmlFor="budgetMax">Budget Max</Label>
              <Input
                id="budgetMax"
                type="number"
                className="mt-1.5"
                {...register('budgetMax', {
                  setValueAs: (v) => (v === '' ? undefined : Number(v)),
                })}
              />
              {errors.budgetMax && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3" />
                  {errors.budgetMax.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="submissionDeadline">
              Submission Deadline<span className="text-destructive">*</span>
            </Label>
            <Input
              id="submissionDeadline"
              type="date"
              className="mt-1.5"
              {...register('submissionDeadline')}
            />
            {errors.submissionDeadline && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {errors.submissionDeadline.message}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEditMode ? 'Save Changes' : 'Create RFP'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
