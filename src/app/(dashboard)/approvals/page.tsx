'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PageHeader } from '@/components/layout/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { TableSkeletonRows } from '@/components/ui/table-skeleton'
import { cn } from '@/lib/utils'
import { useApprovals } from '@/lib/queries/approvals'
import { slaColor, SLA_TEXT_CLASSES } from '@/lib/sla'

export default function ApprovalsPage() {
  const router = useRouter()
  const [scope, setScope] = useState<'pending' | 'all'>('pending')
  const { data, isLoading } = useApprovals(scope)
  const approvals = data?.approvals ?? []

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Approvals"
        description="Review and decide on vendor selections submitted for your approval."
      />

      <div className="mb-4 flex gap-2">
        {(['pending', 'all'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScope(s)}
            className={cn(
              'rounded-sm px-3 py-1.5 text-sm font-medium capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              scope === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            )}
          >
            {s === 'pending' ? 'Pending' : 'All'}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded border border-border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                RFP
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Vendor
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Submitted By
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Submitted
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                SLA Due
              </TableHead>
              <TableHead className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Status
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeletonRows columns={6} />
            ) : approvals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                  No approval requests
                </TableCell>
              </TableRow>
            ) : (
              approvals.map((approval) => (
                <TableRow
                  key={approval.id}
                  className="cursor-pointer bg-card hover:bg-accent/40"
                  onClick={() => router.push(`/approvals/${approval.id}`)}
                >
                  <TableCell className="text-sm text-foreground">{approval.rfps?.title ?? '—'}</TableCell>
                  <TableCell className="text-sm text-foreground">
                    {approval.vendor_accounts?.company_name ?? '—'}
                  </TableCell>
                  <TableCell className="text-sm text-foreground">
                    {approval.submitter?.full_name ?? '—'}
                  </TableCell>
                  <TableCell className="text-sm text-foreground">
                    {new Date(approval.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className={cn('text-sm', SLA_TEXT_CLASSES[slaColor(approval.sla_due_at)])}>
                    {new Date(approval.sla_due_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={approval.status} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
