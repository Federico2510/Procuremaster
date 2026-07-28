import { useState } from 'react'
import { View, Text } from 'react-native'
import * as Linking from 'expo-linking'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'expo-router'
import { supabase } from '../../src/lib/supabase/client'
import { requestResetSchema, type RequestResetFormValues } from '../../src/lib/schemas/auth'
import { Button } from '../../src/components/ui/button'
import { TextInput } from '../../src/components/ui/text-input'
import { ErrorText } from '../../src/components/ui/error-text'

export default function ResetPasswordRequestScreen() {
  const router = useRouter()
  const [sent, setSent] = useState(false)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RequestResetFormValues>({ resolver: zodResolver(requestResetSchema) })

  async function onSubmit(values: RequestResetFormValues) {
    await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: Linking.createURL('reset-password-confirm'),
    })
    // Always show success regardless of whether the email exists (security) —
    // same behavior as web's request-reset page.
    setSent(true)
  }

  if (sent) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-4">
        <Text className="text-center text-2xl font-bold text-foreground">Check your email</Text>
        <Text className="text-center text-muted-foreground">
          If that email exists, a reset link has been sent.
        </Text>
        <Button onPress={() => router.replace('/login')} className="max-w-xs">
          Back to Login
        </Button>
      </View>
    )
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-4">
      <View className="w-full max-w-sm gap-5 rounded border border-border bg-card p-6">
        <Text className="text-2xl font-bold text-card-foreground">Reset your password</Text>
        <Text className="text-sm text-muted-foreground">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </Text>

        <View className="gap-1.5">
          <Text className="text-sm text-card-foreground">Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value ?? ''}
              />
            )}
          />
          {errors.email && <ErrorText>{errors.email.message ?? 'Invalid email'}</ErrorText>}
        </View>

        <Button onPress={handleSubmit(onSubmit)} loading={isSubmitting}>
          Send Reset Link
        </Button>
      </View>
    </View>
  )
}
