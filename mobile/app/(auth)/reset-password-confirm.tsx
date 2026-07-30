import { useCallback, useEffect, useState } from 'react'
import { View, Text } from 'react-native'
import * as Linking from 'expo-linking'
import * as QueryParams from 'expo-auth-session/build/QueryParams'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { setPasswordSchema, type SetPasswordFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'
import { AuthScreen } from '../../src/components/ui/auth-screen'
import { Card } from '../../src/components/ui/card'

export default function ResetPasswordConfirmScreen() {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(false)
  const [linkError, setLinkError] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const url = Linking.useURL()

  const createSessionFromUrl = useCallback(async (incomingUrl: string) => {
    try {
      const { params, errorCode } = QueryParams.getQueryParams(incomingUrl)
      if (errorCode || !params.access_token || !params.refresh_token) {
        setLinkError(true)
        return
      }
      const { error } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      })
      if (error) {
        setLinkError(true)
        return
      }
      setSessionReady(true)
    } catch {
      setLinkError(true)
    }
  }, [])

  useEffect(() => {
    if (url) {
      createSessionFromUrl(url)
      return
    }
    const timeout = setTimeout(() => setLinkError(true), 5000)
    return () => clearTimeout(timeout)
  }, [url, createSessionFromUrl])

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordFormValues>({ resolver: zodResolver(setPasswordSchema) })

  async function onSubmit(values: SetPasswordFormValues) {
    setServerError(null)
    const { error } = await supabase.auth.updateUser({ password: values.password })
    if (error) {
      setServerError(error.message)
      return
    }
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (linkError) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-background px-4">
        <Text className="text-2xl font-bold text-foreground">Link expired</Text>
        <Text className="text-center text-muted-foreground">
          This link has expired. Request a new one.
        </Text>
      </View>
    )
  }

  if (!sessionReady) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Verifying link…</Text>
      </View>
    )
  }

  return (
    <AuthScreen>
      <Card className="w-full max-w-sm gap-5">
        <Text className="text-2xl font-bold text-card-foreground">Set a new password</Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">New Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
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

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Confirm Password</Text>
          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                secureTextEntry
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.confirmPassword && (
            <ErrorText>{errors.confirmPassword.message ?? 'Passwords must match'}</ErrorText>
          )}
        </View>

        {serverError && <ErrorText>{serverError}</ErrorText>}

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Set Password
        </Button>
      </Card>
    </AuthScreen>
  )
}
