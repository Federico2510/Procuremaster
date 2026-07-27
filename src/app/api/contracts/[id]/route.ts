import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { updateContractSchema } from '@/lib/schemas/contract'
import { logActivity } from '@/lib/activity'
import type { Database } from '@/types/database'

type ContractUpdate = Database['public']['Tables']['contracts']['Update']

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

  if (appMetadata.role !== 'procurement_manager' && appMetadata.role !== 'finance_approver') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: contract, error } = await supabase
    .from('contracts')
    .select('*, rfps(title), vendor_accounts(company_name)')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (error || !contract) {
    return NextResponse.json({ error: 'Contract not found', code: 'not_found' }, { status: 404 })
  }

  const { data: activity } = await supabase
    .from('activity_log')
    .select('*')
    .eq('entity_type', 'contract')
    .eq('entity_id', params.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return NextResponse.json({ contract, activity: activity ?? [] }, { status: 200 })
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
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
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: existing, error: fetchError } = await supabase
    .from('contracts')
    .select('*')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Contract not found', code: 'not_found' }, { status: 404 })
  }

  const body = await request.json()
  const parsed = updateContractSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { title, value, currency, paymentTerms, startDate, endDate, alertDays, documentPath } = parsed.data
  const updatePayload: ContractUpdate = {}
  if (title !== undefined) updatePayload.title = title
  if (value !== undefined) updatePayload.value = value
  if (currency !== undefined) updatePayload.currency = currency
  if (paymentTerms !== undefined) updatePayload.payment_terms = paymentTerms
  if (startDate !== undefined) updatePayload.start_date = startDate
  if (endDate !== undefined) updatePayload.end_date = endDate
  if (alertDays !== undefined) updatePayload.alert_days = alertDays
  if (documentPath !== undefined) updatePayload.document_path = documentPath

  const { data: updated, error: updateError } = await supabase
    .from('contracts')
    .update(updatePayload)
    .eq('id', params.id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
  }

  await logActivity({
    orgId: existing.org_id,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'contract',
    entityId: existing.id,
    action: 'contract.updated',
    description: `${existing.title} was updated`,
    beforeState: existing,
    afterState: updated,
  })

  return NextResponse.json({ contract: updated }, { status: 200 })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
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
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: existing, error: fetchError } = await supabase
    .from('contracts')
    .select('id, org_id, title')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Contract not found', code: 'not_found' }, { status: 404 })
  }

  const { error } = await supabase.from('contracts').update({ is_deleted: true }).eq('id', params.id)

  if (error) {
    return NextResponse.json({ error: error.message, code: 'delete_failed' }, { status: 400 })
  }

  await logActivity({
    orgId: existing.org_id,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'contract',
    entityId: existing.id,
    action: 'contract.deleted',
    description: `${existing.title} was removed`,
  })

  return NextResponse.json({ success: true }, { status: 200 })
}
