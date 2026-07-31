import { useState, useCallback } from 'react'
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Clock, CheckCircle2, XCircle, Timer } from 'lucide-react-native'
import { StatCard } from './stat-card'
import { SectionCard } from '../ui/section-card'
import { DashboardHeader } from '../layout/dashboard-header'
import { useDashboardStats, type FaDashboardStats } from '../../lib/queries/dashboard'
import { usePendingApprovals } from '../../lib/queries/approvals'
import { slaColor, SLA_TEXT_CLASSES } from '../../lib/sla'

function formatHours(hours: number | null) {
  if (hours === null) return '—'
  if (hours < 24) return `${hours.toFixed(1)}h`
  return `${(hours / 24).toFixed(1)}d`
}

export function FaDashboard() {
  const {
    data: statsData,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useDashboardStats()
  const stats = statsData as FaDashboardStats | undefined
  const {
    data: pending,
    isLoading,
    isError,
    refetch: refetchPending,
  } = usePendingApprovals(8)

  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([refetchStats(), refetchPending()])
    setRefreshing(false)
  }, [refetchStats, refetchPending])

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <DashboardHeader subtitle="Review vendor selections awaiting your approval." />

        {statsError && <Text className="text-sm text-destructive">Could not load dashboard stats</Text>}
        <View className="flex-row flex-wrap justify-between gap-y-3">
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
        </View>

        <SectionCard title="Pending Approvals">
          {isLoading ? (
            <ActivityIndicator />
          ) : isError ? (
            <Text className="py-4 text-center text-sm text-destructive">Could not load approvals</Text>
          ) : !pending || pending.length === 0 ? (
            <Text className="py-4 text-center text-sm text-muted-foreground">No pending approvals.</Text>
          ) : (
            <View className="gap-2">
              {pending.map((approval) => (
                <View key={approval.id} className="flex-row items-center justify-between rounded border border-border p-3">
                  <View className="flex-1 pr-2">
                    <Text className="text-sm font-medium text-foreground">{approval.rfps?.title ?? 'RFP'}</Text>
                    <Text className="text-xs text-muted-foreground">
                      Submitted by {approval.submitter?.full_name ?? 'Unknown'}
                    </Text>
                  </View>
                  <Text className={`text-xs ${SLA_TEXT_CLASSES[slaColor(approval.sla_due_at)]}`}>
                    Due {new Date(approval.sla_due_at).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      </ScrollView>
    </SafeAreaView>
  )
}
