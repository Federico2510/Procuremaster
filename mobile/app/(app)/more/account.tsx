import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../../../src/lib/supabase/client'
import { useAuth } from '../../../src/lib/auth/auth-provider'
import { Button } from '../../../src/components/ui/button'

export default function AccountScreen() {
  const router = useRouter()
  const { session } = useAuth()

  async function onSignOut() {
    try {
      await supabase.auth.signOut()
    } catch {
      // best-effort — still navigate to login even if sign-out itself failed
    }
    router.replace('/login')
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="gap-4 p-4">
        <Text className="text-2xl font-bold text-foreground">Account</Text>
        <Text className="text-sm text-muted-foreground">{session?.user.email}</Text>
        <Button onPress={onSignOut}>Sign Out</Button>
      </View>
    </SafeAreaView>
  )
}
