import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { Button } from '../../src/components/ui/button'

export default function AppHome() {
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
      <Text className="text-xl font-semibold text-foreground">You're in — ProcureMaster</Text>
      <Text className="text-center text-muted-foreground">
        The dashboard and every other screen ship in later phases (M1+). This placeholder
        confirms auth and routing work end-to-end.
      </Text>
      <Button onPress={onSignOut} className="max-w-xs">
        Sign Out
      </Button>
    </View>
  )
}
