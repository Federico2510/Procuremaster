'use client'

import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { StatusBadge } from '@/components/ui/status-badge'
import { PageSpinner } from '@/components/ui/page-spinner'
import { useRequirement } from '@/lib/queries/requirements'

export default function RequirementDetailPage() {
  const params = useParams<{ id: string }>()
  const { data, isLoading } = useRequirement(params.id)

  if (isLoading || !data) {
    return <PageSpinner />
  }

  const { requirement, linkedRfp } = data

  return (
    <div>
      <Breadcrumb items={[{ label: 'Requirements', href: '/requirements' }, { label: requirement.title }]} />

      <div className="px-8 py-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground">{requirement.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Submitted {new Date(requirement.created_at).toLocaleDateString()} by{' '}
              {requirement.profiles?.full_name ?? 'Unknown'}
            </p>
          </div>
          <StatusBadge status={requirement.status} />
        </div>

        <div className="max-w-2xl space-y-6 rounded border border-border bg-card p-6">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Description</p>
            <p className="mt-1 text-sm text-foreground">{requirement.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Department</p>
              <p className="mt-1 text-sm text-foreground">{requirement.department}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Priority</p>
              <p className="mt-1 text-sm capitalize text-foreground">{requirement.priority}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Estimated Budget</p>
              <p className="mt-1 text-sm text-foreground">{requirement.budget_estimate ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Required By</p>
              <p className="mt-1 text-sm text-foreground">
                {requirement.required_by ? new Date(requirement.required_by).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>

          {linkedRfp && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Linked RFP</p>
              <Link
                href={`/pipeline/rfp/${linkedRfp.id}/report`}
                className="mt-1 inline-flex text-sm font-medium text-primary hover:underline"
              >
                {linkedRfp.title}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
