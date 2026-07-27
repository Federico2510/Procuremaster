import type { AppMetadata } from '../../../../src/types'

/**
 * Decodes the app_metadata claims injected into the JWT payload by
 * custom_access_token_hook (see supabase/migrations/0022_functions.sql).
 * Ported verbatim from the web app's src/lib/supabase/jwt.ts — same JWT
 * shape, same custom claims, same hook.
 */
export function decodeAppMetadata(accessToken: string): Partial<AppMetadata> {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return {}
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const json =
      typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('utf-8')
    const claims = JSON.parse(json)
    return (claims.app_metadata ?? {}) as Partial<AppMetadata>
  } catch {
    return {}
  }
}
