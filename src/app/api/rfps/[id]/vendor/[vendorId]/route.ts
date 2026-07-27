import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { Tables } from '@/types'

export async function GET(_request: Request, { params }: { params: { id: string; vendorId: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: entry } = await supabase
    .from('rfp_vendor_entries')
    .select('id, status')
    .eq('rfp_id', params.id)
    .eq('vendor_account_id', params.vendorId)
    .single()

  if (!entry) {
    return NextResponse.json({ error: 'Vendor not found on this RFP', code: 'not_found' }, { status: 404 })
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select('id, status')
    .eq('rfp_id', params.id)
    .eq('vendor_account_id', params.vendorId)
    .maybeSingle()

  let documents: Tables<'documents'>[] = []
  let complianceFlags: Tables<'compliance_flags'>[] = []

  if (submission) {
    const { data: docs } = await supabase
      .from('documents')
      .select('*')
      .eq('submission_id', submission.id)
      .order('created_at', { ascending: true })
    documents = docs ?? []

    if (documents.length > 0) {
      const { data: flags } = await supabase
        .from('compliance_flags')
        .select('*')
        .in(
          'document_id',
          documents.map((d) => d.id)
        )
        .order('severity', { ascending: true })
      complianceFlags = flags ?? []
    }
  }

  const { data: evaluation } = await supabase
    .from('evaluations')
    .select('id, status, scoring_run_count')
    .eq('rfp_id', params.id)
    .single()

  let scores: (Tables<'vendor_scores'> & {
    evaluation_criteria: Pick<Tables<'evaluation_criteria'>, 'name' | 'description' | 'weight' | 'sort_order'>
  })[] = []
  if (evaluation && evaluation.scoring_run_count > 0) {
    const { data } = await supabase
      .from('vendor_scores')
      .select('*, evaluation_criteria!inner(name, description, weight, sort_order)')
      .eq('evaluation_id', evaluation.id)
      .eq('vendor_account_id', params.vendorId)
      .eq('scoring_run', evaluation.scoring_run_count)
      .order('sort_order', { foreignTable: 'evaluation_criteria', ascending: true })
    scores = data ?? []
  }

  const { data: activity } = await supabase
    .from('activity_log')
    .select('*')
    .eq('entity_type', 'rfp_vendor_entry')
    .eq('entity_id', entry.id)
    .order('created_at', { ascending: false })

  return NextResponse.json(
    {
      vendorStatus: entry.status,
      submission,
      documents,
      complianceFlags,
      evaluationStatus: evaluation?.status ?? 'not_started',
      scores,
      activity: activity ?? [],
    },
    { status: 200 }
  )
}
