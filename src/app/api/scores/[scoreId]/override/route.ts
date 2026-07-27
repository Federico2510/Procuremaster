import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { logActivity } from '@/lib/activity'
import { z } from 'zod'

const overrideSchema = z.object({
  overrideScore: z.coerce.number().min(0, 'Score must be between 0 and 10').max(10, 'Score must be between 0 and 10'),
  overrideJustification: z.string().min(1, 'A justification note is required'),
})

export async function PATCH(request: Request, { params }: { params: { scoreId: string } }) {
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
  const parsed = overrideSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data: existing } = await supabase
    .from('vendor_scores')
    .select('org_id, ai_score, override_score, evaluations(rfp_id), evaluation_criteria(name)')
    .eq('id', params.scoreId)
    .single()

  const { data, error } = await supabase
    .from('vendor_scores')
    .update({
      override_score: parsed.data.overrideScore,
      override_justification: parsed.data.overrideJustification,
      overridden_by: user.id,
      overridden_at: new Date().toISOString(),
    })
    .eq('id', params.scoreId)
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
      entityType: 'vendor_score',
      entityId: params.scoreId,
      action: 'score.overridden',
      description: `Score for "${existing.evaluation_criteria?.name ?? 'a criterion'}" overridden to ${parsed.data.overrideScore}`,
      beforeState: { score: existing.override_score ?? existing.ai_score },
      afterState: { score: parsed.data.overrideScore, justification: parsed.data.overrideJustification },
      metadata: { rfpId: existing.evaluations?.rfp_id },
    })
  }

  return NextResponse.json({ score: data }, { status: 200 })
}
