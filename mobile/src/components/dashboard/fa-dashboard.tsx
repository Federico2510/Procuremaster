import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native'
import { Clock, CheckCircle2, XCircle, Timer, Search } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { StatCard } from './stat-card'
import { SectionCard } from '../ui/section-card'
import { NotificationBell } from '../layout/notification-bell'
import { useDashboardStats, type FaDashboardStats } from '../../lib/queries/dashboard'
import { usePendingApprovals } from '../../lib/queries/approvals'
import { slaColor, SLA_TEXT_CLASSES } from '../../lib/sla'

function formatHours(hours: number | null) {
  if (hours === null) return '—'
  if (hours < 24) return `${hours.toFixed(1)}h`
  return `${(hours / 24).toFixed(1)}d`
}

export function FaDashboard() {
  const router = useRouter()
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as FaDashboardStats | undefined
  const { data: pending, isLoading, isError } = usePendingApprovals(8)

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
      <Text className="-mt-3 text-sm text-muted-foreground">Review vendor selections awaiting your approval.</Text>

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
  )
}
