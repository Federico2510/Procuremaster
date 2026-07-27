import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import type { Tables } from '@/types'

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const {
    data: { session },
  } = await supabase.auth.getSession()
  const appMetadata = session ? decodeAppMetadata(session.access_token) : {}

  if (appMetadata.role !== 'procurement_manager' && appMetadata.role !== 'department_head') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const [direct, related] = await Promise.all([
    supabase
      .from('activity_log')
      .select('*')
      .eq('entity_type', 'rfp')
      .eq('entity_id', params.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('activity_log')
      .select('*')
      .eq('metadata->>rfpId', params.id)
      .order('created_at', { ascending: false }),
  ])

  if (direct.error) {
    return NextResponse.json({ error: direct.error.message, code: 'fetch_failed' }, { status: 400 })
  }

  const merged = [...(direct.data ?? []), ...(related.data ?? [])].sort(
    (a: Tables<'activity_log'>, b: Tables<'activity_log'>) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  return NextResponse.json({ activity: merged }, { status: 200 })
}
