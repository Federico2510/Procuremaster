import { View, Text, ActivityIndicator } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'

type StatCardProps = {
  label: string
  value: number | string
  icon: LucideIcon
  isLoading?: boolean
}

export function StatCard({ label, value, icon: Icon, isLoading }: StatCardProps) {
  return (
    <View className="w-[48%] rounded border border-border bg-card p-4">
      <View className="mb-2 size-8 items-center justify-center rounded-full bg-primary/10">
        <Icon size={16} color="#225ce0" />
      </View>
      <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
      {isLoading ? (
        <ActivityIndicator className="mt-2" />
      ) : (
        <Text className="mt-1 text-2xl font-bold text-foreground">{value}</Text>
      )}
    </View>
  )
}
