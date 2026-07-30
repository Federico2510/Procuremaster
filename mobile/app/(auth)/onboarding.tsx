import { useEffect, useState } from 'react'
import { View, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { useAuth } from '../../src/lib/auth/auth-provider'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'
import { AuthScreen } from '../../src/components/ui/auth-screen'
import { Card } from '../../src/components/ui/card'

export default function OnboardingScreen() {
  const router = useRouter()
  const { session, appMetadata } = useAuth()
  const [orgName, setOrgName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // signup.tsx navigates here before its own signInWithPassword() resolves
    // (deliberately, to avoid a routing-guard eviction race — see signup.tsx),
    // so this screen can mount before AuthProvider's session is ready. Fetching
    // immediately would hit RLS unauthenticated and permanently fail ("Could not
    // load organisation") with no retry. Wait for a session instead; if one
    // never arrives (signInWithPassword failed), fall back to an error after a
    // few seconds rather than showing "Loading…" forever.
    if (!session) {
      const timeout = setTimeout(() => {
        setError('Could not sign you in. Please try logging in.')
        setLoading(false)
      }, 5000)
      return () => clearTimeout(timeout)
    }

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
  }, [session])

  async function onComplete() {
    setError(null)
    if (!orgName.trim()) {
      setError('Organisation name is required')
      return
    }
    setSaving(true)

    // An explicit .eq() filter is required here even though the org_update RLS
    // policy already scopes rows to the caller's own org (id = get_org_id()):
    // PostgREST independently refuses any UPDATE/DELETE with no filter in the
    // query string ("UPDATE requires a WHERE clause", Postgres error 21000),
    // regardless of what RLS would narrow it to. Confirmed on-device — every
    // save silently failed with this exact error until this filter was added.
    // (The web app's onboarding Step 1 has the identical unfiltered pattern and
    // is very likely affected too — out of scope to fix here, flagged separately.)
    if (!appMetadata.org_id) {
      setError('Could not determine your organisation. Please try logging in again.')
      setSaving(false)
      return
    }
    const { error: orgError } = await supabase
      .from('organisations')
      .update({ name: orgName })
      .eq('id', appMetadata.org_id)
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
