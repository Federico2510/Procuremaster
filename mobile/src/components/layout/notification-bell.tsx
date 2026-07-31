import { useState } from 'react'
import { View, Text, Pressable, Modal, FlatList } from 'react-native'
import { useRouter } from 'expo-router'
import { Bell, X } from 'lucide-react-native'
import { useNotifications, notificationTabHref } from '../../lib/queries/notifications'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { data: notifications } = useNotifications()
  const unreadCount = notifications?.length ?? 0

  return (
    <>
      <Pressable onPress={() => setOpen(true)} className="relative p-2">
        <Bell size={22} color="#0f172a" />
        {unreadCount > 0 && (
          <View className="absolute right-1 top-1 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1">
            <Text className="text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 bg-background pt-16">
          <View className="flex-row items-center justify-between border-b border-border px-4 pb-4">
            <Text className="text-xl font-bold text-foreground">Notifications</Text>
            <Pressable onPress={() => setOpen(false)}>
              <X size={22} color="#0f172a" />
            </Pressable>
          </View>
          <FlatList
            data={notifications ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, gap: 12 }}
            ListEmptyComponent={
              <Text className="py-8 text-center text-sm text-muted-foreground">No new notifications</Text>
            }
            renderItem={({ item }) => {
              const href = notificationTabHref(item)
              return (
                <Pressable
                  onPress={() => {
                    setOpen(false)
                    if (href) router.push(href)
                  }}
                  className="border-b border-border pb-3"
                >
                  <Text className="text-sm font-medium text-foreground">{item.title}</Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">{item.body}</Text>
                  <Text className="mt-1 text-xs text-muted-foreground">
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
                </Pressable>
              )
            }}
          />
        </View>
      </Modal>
    </>
  )
}
