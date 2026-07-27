import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import type { Database } from '@/types/database'

const PAGE_SIZE = 50
type ActivityEntity = Database['public']['Enums']['activity_entity']
const ACTIVITY_ENTITIES: ActivityEntity[] = [
  'organisation',
  'profile',
  'vendor_account',
  'requirement',
  'rfp',
  'rfp_vendor_entry',
  'submission',
  'document',
  'evaluation',
  'vendor_score',
  'compliance_flag',
  'approval_request',
  'contract',
  'scoring_template',
]

export async function GET(request: Request) {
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

  if (appMetadata.user_type !== 'internal') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const page = Math.max(0, Number(searchParams.get('page') ?? '0'))
  const entityType = searchParams.get('entityType')
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  let query = supabase
    .from('activity_log')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1)

  if (entityType && ACTIVITY_ENTITIES.includes(entityType as ActivityEntity)) {
    query = query.eq('entity_type', entityType as ActivityEntity)
  }
  if (from) query = query.gte('created_at', from)
  if (to) query = query.lte('created_at', to)

  const { data, error, count } = await query

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json(
    { activity: data, hasMore: (count ?? 0) > (page + 1) * PAGE_SIZE },
    { status: 200 }
  )
}
