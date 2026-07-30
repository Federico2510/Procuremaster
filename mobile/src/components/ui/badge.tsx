import { View, Text } from 'react-native'

type BadgeTone = 'default' | 'success' | 'warning' | 'destructive'

const TONE_CLASSES: Record<BadgeTone, string> = {
  default: 'bg-secondary text-secondary-foreground',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  destructive: 'bg-destructive/10 text-destructive',
}

export function Badge({ tone = 'default', children }: { tone?: BadgeTone; children: string }) {
  const classes = TONE_CLASSES[tone].split(' ')
  const bgClass = classes[0]
  const textClass = classes[1]
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${bgClass}`}>
      <Text className={`text-xs font-medium ${textClass}`}>{children}</Text>
    </View>
  )
}
