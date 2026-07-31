import { View, Text, Pressable, ActivityIndicator } from 'react-native'
import { useRouter } from 'expo-router'
import { SectionCard } from '../ui/section-card'
import { useRecentRfps } from '../../lib/queries/rfps'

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

export function PipelineSnapshotList() {
  const router = useRouter()
  const { data: rfps, isLoading, isError } = useRecentRfps(5)

  return (
    <SectionCard title="Pipeline Snapshot" actionLabel="View all" onActionPress={() => router.push('/pipeline')}>
      {isLoading ? (
        <ActivityIndicator />
      ) : isError ? (
        <Text className="py-4 text-center text-sm text-destructive">Could not load pipeline</Text>
      ) : !rfps || rfps.length === 0 ? (
        <Text className="py-4 text-center text-sm text-muted-foreground">No RFPs yet</Text>
      ) : (
        <View className="gap-2">
          {rfps.map((rfp) => (
            <Pressable
              key={rfp.id}
              onPress={() => router.push('/pipeline')}
              className="rounded border border-border p-3"
            >
              <Text className="text-sm font-medium text-foreground">{rfp.title}</Text>
              <Text className="mt-0.5 text-xs text-muted-foreground">
                {rfp.department} · {STATUS_LABELS[rfp.status] ?? rfp.status} · {rfp.vendor_count} vendor
                {rfp.vendor_count === 1 ? '' : 's'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </SectionCard>
  )
}
