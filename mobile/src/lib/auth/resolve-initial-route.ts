import type { AppMetadata } from '../../../../src/types'

export type InitialRoute = '/login' | '/(app)' | '/vendor-unavailable'

/**
 * Mirrors the web login handler's post-auth routing (src/app/(auth)/login/page.tsx):
 * missing org_id/user_type means the custom_access_token_hook didn't inject
 * claims, which only happens for a deactivated profile/vendor_account —
 * treated the same as "not authenticated".
 */
export function resolveInitialRoute(
  hasSession: boolean,
  appMetadata: Partial<AppMetadata>
): InitialRoute {
  if (!hasSession) return '/login'
  if (!appMetadata.org_id || !appMetadata.user_type) return '/login'
  if (appMetadata.user_type === 'vendor') return '/vendor-unavailable'
  return '/(app)'
}
