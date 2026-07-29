import type { InitialRoute } from './resolve-initial-route'

/** Where the root guard should send the user, or `null` to leave them alone. */
export type RedirectTarget = '/login' | '/' | '/vendor-unavailable'

/**
 * Auth-group screens an authenticated user has no business sitting on.
 *
 * This is deliberately an ALLOWLIST of screens that trigger eviction rather
 * than an exemption list of screens that don't, mirroring the web middleware
 * (src/lib/supabase/middleware.ts), which only bounces an authenticated user
 * off /login and /signup. Every other auth-group screen owns its own session
 * lifecycle and must be left alone:
 *
 *  - reset-password-confirm calls supabase.auth.setSession() with the recovery
 *    tokens from the email link, which produces a REAL session with full
 *    claims. An exemption-list guard fires the moment that resolves and throws
 *    the user out before they can set a new password.
 *  - onboarding runs after signup, when the user is already authenticated.
 *
 * As an allowlist, screens added in later phases (M1-M7) are safe by default
 * instead of being a new hole each time.
 */
const AUTH_SCREENS_THAT_EVICT_WHEN_AUTHENTICATED = ['login', 'signup']

export function resolveRedirect(
  target: InitialRoute,
  segments: readonly string[]
): RedirectTarget | null {
  const inAuthGroup = segments[0] === '(auth)'
  const inAppGroup = segments[0] === '(app)'
  const onVendorScreen = segments[0] === 'vendor-unavailable'
  const onEvictableAuthScreen =
    inAuthGroup && AUTH_SCREENS_THAT_EVICT_WHEN_AUTHENTICATED.includes(segments[1] ?? '')

  // Unauthenticated (or missing claims): every screen outside the auth group
  // is protected. This branch is a genuine "everything except" and stays so.
  if (target === '/login') {
    return inAuthGroup ? null : '/login'
  }

  // Authenticated from here down — leave every non-evictable auth screen alone,
  // whichever home the user would otherwise be sent to.
  if (inAuthGroup && !onEvictableAuthScreen) {
    return null
  }

  if (target === '/vendor-unavailable') {
    return onVendorScreen ? null : '/vendor-unavailable'
  }

  return inAppGroup ? null : '/'
}
