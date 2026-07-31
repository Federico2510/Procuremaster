import { View, Text, Pressable } from 'react-native'
import { Card } from './card'

type SectionCardProps = {
  title: string
  actionLabel?: string
  onActionPress?: () => void
  children: React.ReactNode
}

export function SectionCard({ title, actionLabel, onActionPress, children }: SectionCardProps) {
  return (
    <Card className="w-full gap-4 p-6">
      <View className="flex-row items-center justify-between">
        <Text className="text-xl font-bold text-card-foreground">{title}</Text>
        {actionLabel && onActionPress && (
          <Pressable onPress={onActionPress}>
            <Text className="text-sm font-medium text-primary">{actionLabel}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </Card>
  )
}
