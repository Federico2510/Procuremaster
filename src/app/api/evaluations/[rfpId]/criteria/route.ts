import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { saveCriteriaSchema } from '@/lib/schemas/evaluation'

export async function PUT(request: Request, { params }: { params: { rfpId: string } }) {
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

  if (appMetadata.role !== 'procurement_manager') {
    return NextResponse.json(
      { error: 'Only Procurement Managers can set evaluation criteria', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = saveCriteriaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const totalWeight = parsed.data.criteria.reduce((sum, c) => sum + c.weight, 0)
  if (Math.abs(totalWeight - 100) > 0.01) {
    return NextResponse.json(
      { error: `Criteria weights must sum to exactly 100 (currently ${totalWeight})`, code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data: evaluation, error: evaluationError } = await supabase
    .from('evaluations')
    .select('id, org_id')
    .eq('rfp_id', params.rfpId)
    .single()

  if (evaluationError || !evaluation) {
    return NextResponse.json({ error: 'Evaluation not found', code: 'not_found' }, { status: 404 })
  }

  const { error: deleteError } = await supabase
    .from('evaluation_criteria')
    .delete()
    .eq('evaluation_id', evaluation.id)

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message, code: 'update_failed' }, { status: 400 })
  }

  const rows = parsed.data.criteria.map((c, index) => ({
    org_id: evaluation.org_id,
    evaluation_id: evaluation.id,
    name: c.name,
    description: c.description ?? null,
    weight: c.weight,
    sort_order: index,
    is_ai_suggested: false,
  }))

  const { data: criteria, error: insertError } = await supabase
    .from('evaluation_criteria')
    .insert(rows)
    .select()
    .order('sort_order', { ascending: true })

  if (insertError) {
    return NextResponse.json({ error: insertError.message, code: 'update_failed' }, { status: 400 })
  }

  const { data: updatedEvaluation, error: updateError } = await supabase
    .from('evaluations')
    .update({
      status: 'criteria_pending',
      criteria_confirmed_at: new Date().toISOString(),
      criteria_confirmed_by: user.id,
    })
    .eq('id', evaluation.id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
  }

  return NextResponse.json({ evaluation: updatedEvaluation, criteria }, { status: 200 })
}
