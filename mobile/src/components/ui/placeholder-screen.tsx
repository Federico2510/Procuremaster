import { View, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export function PlaceholderScreen({ title, phase }: { title: string; phase: string }) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-2xl font-bold text-foreground">{title}</Text>
        <Text className="text-center text-muted-foreground">Coming in Phase {phase}.</Text>
      </View>
    </SafeAreaView>
  )
}
