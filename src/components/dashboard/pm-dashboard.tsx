'use client'

import Link from 'next/link'
import { FileText, Users, CheckSquare, FileClock, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { StatCard } from '@/components/dashboard/stat-card'
import { PipelineSnapshot } from '@/components/dashboard/pipeline-snapshot'
import { useDashboardStats, type PmDashboardStats } from '@/lib/queries/dashboard'
import { useContracts } from '@/lib/queries/contracts'
import { useActivityFeed } from '@/lib/queries/activity'

function daysRemaining(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

export function PmDashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats<PmDashboardStats>()
  const { data: expiringContracts } = useContracts({ status: 'expiring_soon' })
  const { data: activityPages } = useActivityFeed()
  const recentActivity = activityPages?.pages[0]?.activity.slice(0, 5) ?? []

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Dashboard"
        description="Your command centre for the full vendor procurement pipeline."
      />

      <div className="mb-8 grid grid-cols-4 gap-4">
        <StatCard label="Active RFPs" value={stats?.activeRfps ?? 0} icon={FileText} isLoading={statsLoading} />
        <StatCard
          label="Vendors Under Evaluation"
          value={stats?.vendorsUnderEvaluation ?? 0}
          icon={Users}
          isLoading={statsLoading}
        />
        <StatCard
          label="Pending Approvals"
          value={stats?.pendingApprovals ?? 0}
          icon={CheckSquare}
          isLoading={statsLoading}
        />
        <StatCard
          label="Contracts Expiring Soon"
          value={stats?.contractsExpiringSoon ?? 0}
          icon={FileClock}
          isLoading={statsLoading}
        />
      </div>

      <div className="space-y-8">
        <PipelineSnapshot />

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-4 font-heading text-2xl text-card-foreground">Renewal Alerts</h2>
          {!expiringContracts || expiringContracts.contracts.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No contracts expiring soon</p>
          ) : (
            <div className="space-y-2">
              {expiringContracts.contracts.map((c) => (
                <Link
                  key={c.id}
                  href={`/contracts/${c.id}`}
                  className="flex items-center justify-between rounded border border-amber-200 bg-amber-50 p-3 hover:bg-amber-100"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-foreground">{c.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.vendor_accounts?.company_name ?? 'Unknown vendor'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-amber-700">
                    {daysRemaining(c.end_date)} days left
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-2xl text-card-foreground">Recent Activity</h2>
            <Link href="/activity" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No activity recorded yet</p>
          ) : (
            <div className="space-y-2">
              {recentActivity.map((entry) => (
                <div key={entry.id} className="border-b border-border pb-2 text-sm last:border-0">
                  <p className="text-foreground">{entry.description}</p>
                  <p className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
