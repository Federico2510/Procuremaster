import { useEffect, useState } from 'react'
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'
import { AuthScreen } from '../../src/components/ui/auth-screen'
import { Card } from '../../src/components/ui/card'

export default function OnboardingScreen() {
  const router = useRouter()
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('organisations')
      .select('name')
      .single()
      .then(({ data, error }) => {
        if (error) {
          setError('Could not load organisation')
        } else if (data) {
          setOrgName(data.name)
        }
        setLoading(false)
      })
  }, [])

  async function onComplete() {
    setError(null)
    if (!orgName.trim()) {
      setError('Organisation name is required')
      return
    }
    setSaving(true)

    // No .eq() filter needed — the org_update RLS policy already scopes this
    // to the caller's own org (id = get_org_id()). Same pattern as web's
    // onboarding Step 1 (src/app/(auth)/onboarding/page.tsx).
    const { error: orgError } = await supabase.from('organisations').update({ name: orgName })
    if (orgError) {
      setError('Could not save organisation. Please try again.')
      setSaving(false)
      return
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ onboarding_complete: true })
        .eq('id', user.id)
      if (profileError) {
        setError('Could not complete setup. Please try again.')
        setSaving(false)
        return
      }
    }

    setSaving(false)
    router.replace('/')
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Loading…</Text>
      </View>
    )
  }

  return (
    <AuthScreen>
      <Card className="w-full max-w-sm gap-5">
        <Text className="text-2xl font-bold text-card-foreground">Your workspace</Text>
        <Text className="text-sm text-muted-foreground">
          Confirm your organisation name to finish setting up ProcureMaster. You can invite team
          members later from Settings.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Organisation Name</Text>
          <TextInput value={orgName} onChangeText={setOrgName} />
          {error && <ErrorText>{error}</ErrorText>}
        </View>

        <Button onPress={onComplete} loading={saving}>
          Go to Dashboard
        </Button>
      </Card>
    </AuthScreen>
  )
}
