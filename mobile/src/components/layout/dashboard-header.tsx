import { View, Text, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Search } from 'lucide-react-native'
import { NotificationBell } from './notification-bell'

export function DashboardHeader({ subtitle }: { subtitle: string }) {
  const router = useRouter()
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-foreground">Dashboard</Text>
        <View className="flex-row items-center gap-1">
          <Pressable onPress={() => router.push('/search')} className="p-2">
            <Search size={22} color="#0f172a" />
          </Pressable>
          <NotificationBell />
        </View>
      </View>
      <Text className="text-sm text-muted-foreground">{subtitle}</Text>
    </View>
  )
}
