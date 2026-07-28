import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../supabase/client'
import { decodeAppMetadata } from '../supabase/jwt'
import type { AppMetadata } from '../../../../src/types'

type AuthContextValue = {
  session: Session | null
  appMetadata: Partial<AppMetadata>
  loading: boolean
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  appMetadata: {},
  loading: true,
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: initial } }) => {
      setSession(initial)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    return () => subscription.unsubscribe()
  }, [])

  const appMetadata = session ? decodeAppMetadata(session.access_token) : {}

  return (
    <AuthContext.Provider value={{ session, appMetadata, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
