import { useState, useCallback } from 'react'
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { FileText, Users, CheckSquare, FileClock } from 'lucide-react-native'
import { StatCard } from './stat-card'
import { PipelineSnapshotList } from './pipeline-snapshot-list'
import { SectionCard } from '../ui/section-card'
import { DashboardHeader } from '../layout/dashboard-header'
import { useDashboardStats, type PmDashboardStats } from '../../lib/queries/dashboard'
import { useExpiringContracts } from '../../lib/queries/contracts'
import { useRecentActivity } from '../../lib/queries/activity'

function daysRemaining(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

export function PmDashboard() {
  const {
    data: statsData,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useDashboardStats()
  const stats = statsData as PmDashboardStats | undefined
  const {
    data: expiringContracts,
    isLoading: contractsLoading,
    isError: contractsError,
    refetch: refetchContracts,
  } = useExpiringContracts()
  const {
    data: recentActivity,
    isLoading: activityLoading,
    isError: activityError,
    refetch: refetchActivity,
  } = useRecentActivity(5)

  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([refetchStats(), refetchContracts(), refetchActivity()])
    setRefreshing(false)
  }, [refetchStats, refetchContracts, refetchActivity])

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <DashboardHeader subtitle="Your command centre for the full vendor procurement pipeline." />

        {statsError && <Text className="text-sm text-destructive">Could not load dashboard stats</Text>}
        <View className="flex-row flex-wrap justify-between gap-y-3">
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
        </View>

        <PipelineSnapshotList />

        <SectionCard title="Renewal Alerts">
          {contractsLoading ? (
            <ActivityIndicator />
          ) : contractsError ? (
            <Text className="py-4 text-center text-sm text-destructive">Could not load contracts</Text>
          ) : !expiringContracts || expiringContracts.length === 0 ? (
            <Text className="py-4 text-center text-sm text-muted-foreground">No contracts expiring soon</Text>
          ) : (
            <View className="gap-2">
              {expiringContracts.map((c) => (
                <View key={c.id} className="rounded border border-amber-200 bg-amber-50 p-3">
                  <Text className="text-sm font-medium text-foreground">{c.title}</Text>
                  <View className="mt-0.5 flex-row items-center justify-between">
                    <Text className="text-xs text-muted-foreground">
                      {c.vendor_accounts?.company_name ?? 'Unknown vendor'}
                    </Text>
                    <Text className="text-xs font-medium text-amber-700">{daysRemaining(c.end_date)} days left</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </SectionCard>

        <SectionCard title="Recent Activity">
          {activityLoading ? (
            <ActivityIndicator />
          ) : activityError ? (
            <Text className="py-4 text-center text-sm text-destructive">Could not load activity</Text>
          ) : !recentActivity || recentActivity.length === 0 ? (
            <Text className="py-4 text-center text-sm text-muted-foreground">No activity recorded yet</Text>
          ) : (
            <View className="gap-2">
              {recentActivity.map((entry) => (
                <View key={entry.id} className="border-b border-border pb-2 last:border-0">
                  <Text className="text-sm text-foreground">{entry.description}</Text>
                  <Text className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</Text>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      </ScrollView>
    </SafeAreaView>
  )
}
