import { useState } from 'react'
import { View, Text, TouchableOpacity } from 'react-native'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { decodeAppMetadata } from '../../src/lib/supabase/jwt'
import { loginSchema, type LoginFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'
import { AuthScreen } from '../../src/components/ui/auth-screen'
import { Card } from '../../src/components/ui/card'

export default function LoginScreen() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginFormValues) {
    setServerError(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })

    if (error || !data.session) {
      setServerError('Invalid email or password')
      return
    }

    const appMetadata = decodeAppMetadata(data.session.access_token)
    if (!appMetadata.org_id || !appMetadata.user_type) {
      setServerError('Your account has been disabled. Contact your administrator.')
      await supabase.auth.signOut()
      return
    }

    router.replace(appMetadata.user_type === 'vendor' ? '/vendor-unavailable' : '/')
  }

  return (
    <AuthScreen>
      <Text className="mb-8 text-center text-4xl font-bold text-foreground">ProcureMaster</Text>

      <Card className="w-full max-w-sm gap-5">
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
                autoComplete="current-password"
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
          Sign In
        </Button>

        <TouchableOpacity onPress={() => router.push('/reset-password')}>
          <Text className="text-center text-sm text-muted-foreground">Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/signup')}>
          <Text className="text-center text-sm text-muted-foreground">
            Need an account? <Text className="text-primary">Create one</Text>
          </Text>
        </TouchableOpacity>
      </Card>
    </AuthScreen>
  )
}
