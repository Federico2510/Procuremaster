'use client'

import Link from 'next/link'
import { Clock, CheckCircle2, XCircle, Timer, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { StatCard } from '@/components/dashboard/stat-card'
import { cn } from '@/lib/utils'
import { useDashboardStats, type FaDashboardStats } from '@/lib/queries/dashboard'
import { useApprovals } from '@/lib/queries/approvals'
import { slaColor, SLA_TEXT_CLASSES } from '@/lib/sla'

function formatHours(hours: number | null) {
  if (hours === null) return '—'
  if (hours < 24) return `${hours.toFixed(1)}h`
  return `${(hours / 24).toFixed(1)}d`
}

export function FaDashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats<FaDashboardStats>()
  const { data, isLoading } = useApprovals('pending')

  const pending = (data?.approvals ?? []).slice(0, 8)

  return (
    <div className="px-8 py-8">
      <PageHeader title="Dashboard" description="Review vendor selections awaiting your approval." />

      <div className="mb-8 grid grid-cols-4 gap-4">
        <StatCard label="Pending Approvals" value={stats?.pendingApprovals ?? 0} icon={Clock} isLoading={statsLoading} />
        <StatCard
          label="Approved This Month"
          value={stats?.approvedThisMonth ?? 0}
          icon={CheckCircle2}
          isLoading={statsLoading}
        />
        <StatCard
          label="Rejected This Month"
          value={stats?.rejectedThisMonth ?? 0}
          icon={XCircle}
          isLoading={statsLoading}
        />
        <StatCard
          label="Avg Decision Time"
          value={formatHours(stats?.avgDecisionHours ?? null)}
          icon={Timer}
          isLoading={statsLoading}
        />
      </div>

      <div className="rounded border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-2xl text-card-foreground">Pending Approvals</h2>
          <Link href="/approvals" className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : pending.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No pending approvals.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((approval) => (
              <Link
                key={approval.id}
                href={`/approvals/${approval.id}`}
                className="flex items-center justify-between rounded border border-border p-3 hover:bg-accent/40"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{approval.rfps?.title ?? 'RFP'}</p>
                  <p className="text-xs text-muted-foreground">
                    Submitted by {approval.submitter?.full_name ?? 'Unknown'}
                  </p>
                </div>
                <span className={cn('text-xs', SLA_TEXT_CLASSES[slaColor(approval.sla_due_at)])}>
                  Due {new Date(approval.sla_due_at).toLocaleDateString()}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
