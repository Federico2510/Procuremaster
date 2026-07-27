'use client'

import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { useRfps } from '@/lib/queries/rfps'

const STATUS_LABELS: Record<string, string> = {
  requirements_received: 'Requirements Received',
  rfp_created: 'RFP Created',
  vendors_invited: 'Vendors Invited',
  submissions_in: 'Submissions In',
  under_evaluation: 'Under Evaluation',
  shortlisted: 'Shortlisted',
  approval_pending: 'Approval Pending',
  contracted: 'Contracted',
  archived: 'Archived',
}

export function PipelineSnapshot() {
  const { data, isLoading } = useRfps({ limit: 5 })
  const rfps = data?.rfps ?? []

  return (
    <div className="rounded border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="font-heading text-2xl text-card-foreground">Pipeline Snapshot</h2>
        <Link href="/pipeline" className="text-sm text-primary hover:underline">
          View all
        </Link>
      </div>
      <div className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : rfps.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">No RFPs yet</p>
        ) : (
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  RFP Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Department
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Stage
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Vendors
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Last Activity
                </th>
              </tr>
            </thead>
            <tbody>
              {rfps.map((rfp) => (
                <tr key={rfp.id} className="border-b border-border last:border-0 hover:bg-accent/40">
                  <td className="px-4 py-3 text-sm text-foreground">
                    <Link href={`/pipeline/rfp/${rfp.id}`} className="hover:underline">
                      {rfp.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{rfp.department}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {STATUS_LABELS[rfp.status] ?? rfp.status}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{rfp.vendor_count}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(rfp.updated_at), { addSuffix: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
