import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'

export async function GET(_request: Request, { params }: { params: { rfpId: string } }) {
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

  const { data: evaluation, error: evaluationError } = await supabase
    .from('evaluations')
    .select('*')
    .eq('rfp_id', params.rfpId)
    .single()

  if (evaluationError || !evaluation) {
    return NextResponse.json({ error: 'Evaluation not found', code: 'not_found' }, { status: 404 })
  }

  const { data: criteria, error: criteriaError } = await supabase
    .from('evaluation_criteria')
    .select('*')
    .eq('evaluation_id', evaluation.id)
    .order('sort_order', { ascending: true })

  if (criteriaError) {
    return NextResponse.json({ error: criteriaError.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ evaluation, criteria }, { status: 200 })
}
