import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import type { UserRole } from '@/types'

// Client-side counterpart to the server's decodeAppMetadata(session) pattern —
// pages rendered for multiple roles (e.g. /approvals/[id] serves both PM and
// FA) need to know which role is viewing to gate which actions render.
export function useCurrentRole(): UserRole | 'vendor' | undefined {
  const [role, setRole] = useState<UserRole | 'vendor' | undefined>(undefined)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setRole(decodeAppMetadata(session.access_token).role)
    })
  }, [])

  return role
}
