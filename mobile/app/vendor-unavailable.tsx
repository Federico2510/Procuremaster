import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../src/lib/supabase/client'
import { Button } from '../src/components/ui/button'

export default function VendorUnavailableScreen() {
  const router = useRouter()

  async function onSignOut() {
    try {
      await supabase.auth.signOut()
    } catch {
      // best-effort — still navigate to login even if sign-out itself failed
    }
    router.replace('/login')
  }

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-4">
      <Text className="text-center text-2xl font-bold text-foreground">
        Not available on mobile yet
      </Text>
      <Text className="text-center text-muted-foreground">
        The vendor portal isn't available in the mobile app yet — please use{' '}
        procuremaster-eight.vercel.app on the web for now.
      </Text>
      <Button onPress={onSignOut} className="max-w-xs">
        Sign Out
      </Button>
    </View>
  )
}
