import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { logActivity } from '@/lib/activity'

export async function PATCH(_request: Request, { params }: { params: { id: string } }) {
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

  const { data: approval, error: fetchError } = await supabase
    .from('approval_requests')
    .select('id, rfp_id, submitted_by, status')
    .eq('id', params.id)
    .single()

  if (fetchError || !approval) {
    return NextResponse.json({ error: 'Approval request not found', code: 'not_found' }, { status: 404 })
  }

  if (approval.submitted_by !== user.id) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }
  if (approval.status !== 'pending') {
    return NextResponse.json(
      { error: 'Only a pending approval request can be recalled', code: 'not_pending' },
      { status: 409 }
    )
  }

  const { data: updated, error: updateError } = await supabase
    .from('approval_requests')
    .update({ status: 'recalled', recalled_at: new Date().toISOString(), recalled_by: user.id })
    .eq('id', approval.id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
  }

  await supabase.from('rfps').update({ status: 'shortlisted' }).eq('id', approval.rfp_id)

  await logActivity({
    orgId: appMetadata.org_id!,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'approval_request',
    entityId: approval.id,
    action: 'approval.recalled',
    description: 'Approval request was recalled by the Procurement Manager',
    beforeState: { status: 'pending' },
    afterState: { status: 'recalled' },
    metadata: { rfpId: approval.rfp_id },
  })

  return NextResponse.json({ approval: updated }, { status: 200 })
}
