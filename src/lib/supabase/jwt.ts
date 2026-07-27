import type { AppMetadata } from '@/types'

/**
 * Decodes the app_metadata claims injected into the JWT payload by
 * custom_access_token_hook (see supabase/migrations/0022_functions.sql).
 *
 * This is NOT the same as `user.app_metadata` returned by getUser() or
 * signInWithPassword() — that reflects the raw `auth.users.raw_app_meta_data`
 * column, which the hook does not modify. The hook only changes the JWT
 * payload at token-issuance time, so org_id/role/user_type must be read from
 * the decoded token itself.
 */
export function decodeAppMetadata(accessToken: string): Partial<AppMetadata> {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return {}
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const json = typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('utf-8')
    const claims = JSON.parse(json)
    return (claims.app_metadata ?? {}) as Partial<AppMetadata>
  } catch {
    return {}
  }
}
