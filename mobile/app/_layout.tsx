import '../global.css'
import { useEffect } from 'react'
import { Slot, useRouter, useSegments } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from '../src/lib/auth/auth-provider'
import { queryClient } from '../src/lib/query-client'
import { resolveInitialRoute } from '../src/lib/auth/resolve-initial-route'
import { resolveRedirect } from '../src/lib/auth/resolve-redirect'

// Hold the native splash until getSession() has resolved, so the first frame
// the user sees is the screen the guard actually decided on.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden (fast refresh, or the splash module isn't active) — harmless.
})

function RootNavigation() {
  const { session, appMetadata, loading } = useAuth()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    const target = resolveInitialRoute(!!session, appMetadata)
    const destination = resolveRedirect(target, segments)
    if (destination) {
      router.replace(destination)
    }
  }, [loading, session, appMetadata, segments, router])

  useEffect(() => {
    if (loading) return
    SplashScreen.hideAsync().catch(() => {
      // Already hidden — harmless.
    })
  }, [loading])

  // Rendering <Slot /> while the session is still resolving would mount
  // app/(app)/index.tsx (there is no root app/index.tsx, so "/" lands there)
  // for a frame on every cold start, flashing authenticated content at
  // signed-out users before the guard redirects.
  if (loading) return null

  return <Slot />
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigation />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
