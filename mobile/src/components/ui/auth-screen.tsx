import type { PropsWithChildren } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'

/**
 * Shared outer shell for every (auth) screen: centers content, keeps it
 * scrollable, and gets out of the way of the keyboard.
 *
 * Without this, the keyboard can cover the active field or the submit
 * button on small devices, since none of the auth screens had their own
 * KeyboardAvoidingView/ScrollView before.
 *
 * Deliberately takes only `children` (no passthrough ViewProps): the inner
 * View's className is the thing every screen used to duplicate, so there's
 * nothing callers need to override here — Card (used for the bordered box
 * inside) still takes its own className for per-screen sizing.
 */
export function AuthScreen({ children }: PropsWithChildren) {
  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View className="flex-1 items-center justify-center bg-background px-4">{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
