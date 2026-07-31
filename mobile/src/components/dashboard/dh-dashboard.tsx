import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native'
import { ClipboardList, Eye, CheckCircle2, Search } from 'lucide-react-native'
import { useRouter } from 'expo-router'
import { StatCard } from './stat-card'
import { SectionCard } from '../ui/section-card'
import { Badge } from '../ui/badge'
import { NotificationBell } from '../layout/notification-bell'
import { useDashboardStats, type DhDashboardStats } from '../../lib/queries/dashboard'
import { useMyRequirements } from '../../lib/queries/requirements'

const STATUS_TONE: Record<string, 'default' | 'success' | 'warning'> = {
  draft: 'default',
  submitted: 'warning',
  in_progress: 'warning',
  vendor_selected: 'success',
  closed: 'success',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  in_progress: 'In Progress',
  vendor_selected: 'Vendor Selected',
  closed: 'Closed',
}

export function DhDashboard() {
  const router = useRouter()
  const { data: statsData, isLoading: statsLoading } = useDashboardStats()
  const stats = statsData as DhDashboardStats | undefined
  const { data: requirements, isLoading, isError } = useMyRequirements(5)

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
        Track the requirements you&apos;ve raised and review vendor evaluations.
      </Text>

      <View className="flex-row flex-wrap justify-between gap-y-3">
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
      </View>

      <SectionCard title="My Requirements">
        {isLoading ? (
          <ActivityIndicator />
        ) : isError ? (
          <Text className="py-4 text-center text-sm text-destructive">Could not load requirements</Text>
        ) : !requirements || requirements.length === 0 ? (
          <Text className="py-4 text-center text-sm text-muted-foreground">
            You haven&apos;t raised any requirements yet.
          </Text>
        ) : (
          <View className="gap-2">
            {requirements.map((req) => (
              <View key={req.id} className="flex-row items-center justify-between rounded border border-border p-3">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-medium text-foreground">{req.title}</Text>
                  <Text className="text-xs text-muted-foreground">{req.department}</Text>
                </View>
                <Badge tone={STATUS_TONE[req.status] ?? 'default'}>{STATUS_LABEL[req.status] ?? req.status}</Badge>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </ScrollView>
  )
}
