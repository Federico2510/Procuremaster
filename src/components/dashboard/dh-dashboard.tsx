'use client'

import Link from 'next/link'
import { ClipboardList, Eye, CheckCircle2, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { StatCard } from '@/components/dashboard/stat-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { useDashboardStats, type DhDashboardStats } from '@/lib/queries/dashboard'
import { useRequirements } from '@/lib/queries/requirements'

export function DhDashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats<DhDashboardStats>()
  const { data, isLoading } = useRequirements()

  const requirements = (data?.requirements ?? []).slice(0, 5)

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Dashboard"
        description="Track the requirements you've raised and review vendor evaluations."
      />

      <div className="mb-8 grid grid-cols-3 gap-4">
        <StatCard
          label="My Open Requirements"
          value={stats?.openRequirements ?? 0}
          icon={ClipboardList}
          isLoading={statsLoading}
        />
        <StatCard label="Awaiting My Review" value={stats?.awaitingReview ?? 0} icon={Eye} isLoading={statsLoading} />
        <StatCard
          label="Completed This Month"
          value={stats?.completedThisMonth ?? 0}
          icon={CheckCircle2}
          isLoading={statsLoading}
        />
      </div>

      <div className="rounded border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-2xl text-card-foreground">My Requirements</h2>
          <Link href="/requirements" className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : requirements.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            You haven&apos;t raised any requirements yet.
          </p>
        ) : (
          <div className="space-y-2">
            {requirements.map((req) => (
              <Link
                key={req.id}
                href={`/requirements/${req.id}`}
                className="flex items-center justify-between rounded border border-border p-3 hover:bg-accent/40"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{req.title}</p>
                  <p className="text-xs text-muted-foreground">{req.department}</p>
                </div>
                <StatusBadge status={req.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
