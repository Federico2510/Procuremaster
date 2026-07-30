import { useState } from 'react'
import { View, Text } from 'react-native'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { API_URL } from '../../src/lib/api/base-url'
import { signupSchema, type SignupFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'
import { AuthScreen } from '../../src/components/ui/auth-screen'
import { Card } from '../../src/components/ui/card'
import { supabase } from '../../src/lib/supabase/client'

export default function SignupScreen() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({ resolver: zodResolver(signupSchema) })

  async function onSubmit(values: SignupFormValues) {
    setServerError(null)

    try {
      const res = await fetch(`${API_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setServerError(body.error ?? 'Something went wrong. Please try again.')
        return
      }

      // Navigate before establishing the session. signInWithPassword() triggers
      // AuthProvider's onAuthStateChange, which re-runs the root routing guard —
      // and that guard update racing against this navigation is a genuine,
      // observed-on-device bug: if the guard sees the session become truthy while
      // segments still read ['(auth)','signup'] (which IS in the guard's
      // evict-when-authenticated allowlist), it evicts straight to '/', skipping
      // onboarding entirely. Moving here first eliminates the race: by the time
      // the session becomes truthy, segments are already ['(auth)','onboarding'],
      // which the guard never evicts from regardless of timing.
      router.replace('/onboarding')

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      })

      if (signInError) {
        // Already navigated to /onboarding. That screen's own org-name fetch will
        // fail without a session and surface "Could not load organisation" —
        // this screen is no longer visible, so there's nothing further to show here.
        return
      }
    } catch {
      setServerError('Network error. Please try again.')
    }
  }

  return (
    <AuthScreen>
      <Text className="mb-8 text-center text-4xl font-bold text-foreground">ProcureMaster</Text>

      <Card className="w-full max-w-sm gap-5">
        <Text className="text-2xl font-bold text-card-foreground">Create your organisation</Text>
        <Text className="text-sm text-muted-foreground">
          Set up your ProcureMaster workspace as the first Procurement Manager.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Organisation Name</Text>
          <Controller
            control={control}
            name="orgName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput onBlur={onBlur} onChangeText={onChange} value={value ?? ''} />
            )}
          />
          {errors.orgName && <ErrorText>{errors.orgName.message ?? 'Required'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Your Full Name</Text>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput onBlur={onBlur} onChangeText={onChange} value={value ?? ''} />
            )}
          />
          {errors.fullName && <ErrorText>{errors.fullName.message ?? 'Required'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.email && <ErrorText>{errors.email.message ?? 'Invalid email'}</ErrorText>}
        </View>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                autoComplete="new-password"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.password && (
            <ErrorText>{errors.password.message ?? 'Invalid password'}</ErrorText>
          )}
        </View>

        {serverError && <ErrorText>{serverError}</ErrorText>}

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Create Workspace
        </Button>
      </Card>
    </AuthScreen>
  )
}
