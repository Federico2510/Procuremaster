import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'

const patchSchema = z.object({
  status: z.enum(['acknowledged', 'escalated']),
})

export async function PATCH(request: Request, { params }: { params: { flagId: string } }) {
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

  const body = await request.json()
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data: existing } = await supabase
    .from('compliance_flags')
    .select('org_id, status, flag_type, documents(submission_id, submissions(rfp_id))')
    .eq('id', params.flagId)
    .single()

  const { data, error } = await supabase
    .from('compliance_flags')
    .update({
      status: parsed.data.status,
      acknowledged_by: user.id,
      acknowledged_at: new Date().toISOString(),
    })
    .eq('id', params.flagId)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'update_failed' }, { status: 400 })
  }

  if (existing) {
    await logActivity({
      orgId: existing.org_id,
      actorId: user.id,
      actorType: 'profile',
      entityType: 'compliance_flag',
      entityId: params.flagId,
      action: `flag.${parsed.data.status}`,
      description: `${existing.flag_type.replace(/_/g, ' ')} flag was ${parsed.data.status}`,
      beforeState: { status: existing.status },
      afterState: { status: parsed.data.status },
      metadata: { rfpId: existing.documents?.submissions?.rfp_id },
    })
  }

  return NextResponse.json({ flag: data }, { status: 200 })
}
