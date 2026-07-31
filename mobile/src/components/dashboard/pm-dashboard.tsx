import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native'
import { FileText, Users, CheckSquare, FileClock, Search } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { StatCard } from './stat-card'
import { PipelineSnapshotList } from './pipeline-snapshot-list'
import { SectionCard } from '../ui/section-card'
import { NotificationBell } from '../layout/notification-bell'
import { useDashboardStats, type PmDashboardStats } from '../../lib/queries/dashboard'
import { useExpiringContracts } from '../../lib/queries/contracts'
import { useRecentActivity } from '../../lib/queries/activity'

function daysRemaining(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

export function PmDashboard() {
  const router = useRouter()
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as PmDashboardStats | undefined
  const { data: expiringContracts, isLoading: contractsLoading, isError: contractsError } = useExpiringContracts()
  const { data: recentActivity, isLoading: activityLoading, isError: activityError } = useRecentActivity(5)

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
        <View className="flex-row items-center gap-1">
          <Pressable onPress={() => router.push('/search')} className="p-2">
            <Search size={22} color="#0f172a" />
          </Pressable>
          <NotificationBell />
        </View>
      </View>
      <Text className="-mt-3 text-sm text-muted-foreground">
        Your command centre for the full vendor procurement pipeline.
      </Text>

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
  )
}
