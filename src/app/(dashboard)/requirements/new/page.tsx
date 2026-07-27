'use client'

import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { requirementSchema, type RequirementFormValues } from '@/lib/schemas/requirement'
import { useCreateRequirement } from '@/lib/queries/requirements'

const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'Finance', 'Operations', 'HR', 'Legal', 'IT']
const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const

export default function NewRequirementPage() {
  const router = useRouter()
  const createRequirement = useCreateRequirement()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RequirementFormValues>({
    resolver: zodResolver(requirementSchema),
    defaultValues: { priority: 'medium', status: 'submitted' },
  })

  async function onSave(values: RequirementFormValues, status: 'draft' | 'submitted') {
    try {
      await createRequirement.mutateAsync({ ...values, status })
      toast.success(status === 'submitted' ? 'Requirement submitted' : 'Saved as draft')
      router.push('/requirements')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save requirement')
    }
  }

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Submit Requirement"
        description="Raise a new procurement requirement for your department."
      />

      <form className="max-w-2xl space-y-5" noValidate>
        <div>
          <Label htmlFor="title">
            Title<span className="text-destructive">*</span>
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
          <Textarea id="description" className="mt-1.5" rows={5} {...register('description')} />
          {errors.description && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
              <AlertCircle className="size-3" />
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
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

          <div>
            <Label htmlFor="priority">Priority</Label>
            <select
              id="priority"
              className="mt-1.5 h-10 w-full rounded border border-input bg-background px-3 text-sm text-foreground"
              {...register('priority')}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="budgetEstimate">Estimated Budget</Label>
            <Input
              id="budgetEstimate"
              type="number"
              className="mt-1.5"
              {...register('budgetEstimate', {
                setValueAs: (v) => (v === '' ? undefined : Number(v)),
              })}
            />
          </div>
          <div>
            <Label htmlFor="requiredBy">Required Delivery Date</Label>
            <Input
              id="requiredBy"
              type="date"
              className="mt-1.5"
              {...register('requiredBy', { setValueAs: (v) => (v === '' ? undefined : v) })}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button
            type="button"
            disabled={createRequirement.isPending}
            onClick={handleSubmit((values) => onSave(values, 'submitted'))}
          >
            {createRequirement.isPending && <Loader2 className="size-4 animate-spin" />}
            Submit Requirement
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={createRequirement.isPending}
            onClick={handleSubmit((values) => onSave(values, 'draft'))}
          >
            Save as Draft
          </Button>
          <Link href="/requirements" className="text-sm text-muted-foreground hover:text-foreground">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
