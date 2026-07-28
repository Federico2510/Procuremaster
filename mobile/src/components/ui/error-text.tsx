import { Text } from 'react-native'

export function ErrorText({ children }: { children: string }) {
  return (
    <Text className="text-sm text-destructive" accessibilityRole="alert">
      {children}
    </Text>
  )
}
