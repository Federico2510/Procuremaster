import '../global.css'
import { useEffect } from 'react'
import { Slot, useRouter, useSegments } from 'expo-router'
import { AuthProvider, useAuth } from '../src/lib/auth/auth-provider'
import { resolveInitialRoute } from '../src/lib/auth/resolve-initial-route'

function RootNavigation() {
  const { session, appMetadata, loading } = useAuth()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    const target = resolveInitialRoute(!!session, appMetadata)
    const inAuthGroup = segments[0] === '(auth)'
    const inAppGroup = segments[0] === '(app)'
    const onVendorScreen = segments[0] === 'vendor-unavailable'
    const segmentsArray = Array.from(segments)
    const onOnboardingScreen = inAuthGroup && segmentsArray[1] === 'onboarding'

    if (target === '/login' && !inAuthGroup) {
      router.replace('/login')
    } else if (target === '/(app)' && !inAppGroup && !onOnboardingScreen) {
      router.replace('/')
    } else if (target === '/vendor-unavailable' && !onVendorScreen) {
      router.replace('/vendor-unavailable')
    }
  }, [loading, session, appMetadata, segments, router])

  return <Slot />
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigation />
    </AuthProvider>
  )
}
