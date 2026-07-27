import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { terminateContractSchema } from '@/lib/schemas/contract'
import { logActivity } from '@/lib/activity'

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
    .select('id, org_id, title, status')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Contract not found', code: 'not_found' }, { status: 404 })
  }

  if (existing.status === 'terminated') {
    return NextResponse.json({ error: 'Contract is already terminated', code: 'already_terminated' }, { status: 409 })
  }

  const body = await request.json()
  const parsed = terminateContractSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data: updated, error: updateError } = await supabase
    .from('contracts')
    .update({
      status: 'terminated',
      terminated_at: new Date().toISOString(),
      terminated_by: user.id,
      termination_reason: parsed.data.reason,
    })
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
    action: 'contract.terminated',
    description: `${existing.title} was terminated: ${parsed.data.reason}`,
    beforeState: { status: existing.status },
    afterState: { status: 'terminated', reason: parsed.data.reason },
  })

  return NextResponse.json({ contract: updated }, { status: 200 })
}
