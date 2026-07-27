import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { generateJson } from '@/lib/gemini/client'
import { scoringPrompt } from '@/lib/gemini/prompts'
import { createNotification } from '@/lib/notifications/create-notification'

type ScoringResult = {
  scores: { criterionName: string; score: number; reasoning: string }[]
}

export async function POST(_request: Request, { params }: { params: { evaluationId: string } }) {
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

  const { data: evaluation, error: evaluationError } = await supabase
    .from('evaluations')
    .select('id, org_id, rfp_id, scoring_run_count')
    .eq('id', params.evaluationId)
    .single()

  if (evaluationError || !evaluation) {
    return NextResponse.json({ error: 'Evaluation not found', code: 'not_found' }, { status: 404 })
  }

  const { data: criteria, error: criteriaError } = await supabase
    .from('evaluation_criteria')
    .select('id, name, description')
    .eq('evaluation_id', evaluation.id)
    .order('sort_order', { ascending: true })

  if (criteriaError) {
    return NextResponse.json({ error: criteriaError.message, code: 'fetch_failed' }, { status: 400 })
  }

  if (!criteria || criteria.length === 0) {
    return NextResponse.json(
      { error: 'Evaluation criteria must be confirmed before scoring', code: 'no_criteria' },
      { status: 400 }
    )
  }

  const { data: submissions, error: submissionsError } = await supabase
    .from('submissions')
    .select('id, vendor_account_id, vendor_accounts(company_name), documents(raw_extraction, extraction_status)')
    .eq('rfp_id', evaluation.rfp_id)

  if (submissionsError) {
    return NextResponse.json({ error: submissionsError.message, code: 'fetch_failed' }, { status: 400 })
  }

  const nextRun = evaluation.scoring_run_count + 1
  const scoredAt = new Date().toISOString()
  const errors: string[] = []
  const scoredSubmissionIds: string[] = []
  let insertedCount = 0

  for (const submission of submissions ?? []) {
    const extractedDocs = submission.documents.filter((d) => d.extraction_status === 'extracted')
    if (extractedDocs.length === 0) continue
    scoredSubmissionIds.push(submission.id)

    const mergedData: Record<string, unknown> = {}
    for (const doc of extractedDocs) {
      const raw = (doc.raw_extraction as Record<string, unknown> | null) ?? {}
      for (const [key, value] of Object.entries(raw)) {
        if (value !== null && value !== undefined) mergedData[key] = value
      }
    }

    const vendorName = submission.vendor_accounts?.company_name ?? 'Unknown Vendor'

    try {
      const result = await generateJson<ScoringResult>(
        scoringPrompt(
          vendorName,
          mergedData,
          criteria.map((c) => ({ name: c.name, description: c.description }))
        )
      )

      const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
      const rows = result.scores
        .map((s, index) => {
          // The model is asked to echo back each criterion's name, but free-text
          // generation doesn't always reproduce it byte-for-byte (punctuation,
          // whitespace) — fall back to positional matching (it was given the
          // criteria list in this same order) rather than silently dropping the
          // score when the exact-name lookup misses.
          const criterion =
            criteria.find((c) => normalize(c.name) === normalize(s.criterionName)) ?? criteria[index]
          if (!criterion) return null
          return {
            org_id: evaluation.org_id,
            evaluation_id: evaluation.id,
            criterion_id: criterion.id,
            vendor_account_id: submission.vendor_account_id,
            scoring_run: nextRun,
            ai_score: s.score,
            ai_reasoning: s.reasoning,
            ai_scored_at: scoredAt,
          }
        })
        .filter((r): r is NonNullable<typeof r> => r !== null)

      if (rows.length > 0) {
        const { error: insertError } = await supabase.from('vendor_scores').insert(rows)
        if (insertError) errors.push(`${vendorName}: ${insertError.message}`)
        else insertedCount += rows.length
      }
    } catch (err) {
      errors.push(`${vendorName}: ${err instanceof Error ? err.message : 'Scoring failed'}`)
    }
  }

  // Only advance the evaluation to 'scored' (and consume a scoring run) if at
  // least one score actually landed — otherwise a fully-failed run (e.g. the
  // Gemini API erroring for every vendor) would falsely claim scoring
  // succeeded, leaving the PM looking at an empty Scores tab with no
  // indication anything went wrong.
  if (insertedCount === 0) {
    return NextResponse.json(
      {
        error: errors[0] ?? 'Scoring failed for all vendors — no scores were saved',
        code: 'scoring_failed',
        errors,
      },
      { status: 502 }
    )
  }

  const { data: updatedEvaluation, error: updateError } = await supabase
    .from('evaluations')
    .update({ status: 'scored', scoring_run_count: nextRun, last_scored_at: scoredAt })
    .eq('id', evaluation.id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
  }

  const { data: rfp } = await supabase.from('rfps').select('title').eq('id', evaluation.rfp_id).single()
  const { data: pms } = await supabase
    .from('profiles')
    .select('id')
    .eq('org_id', evaluation.org_id)
    .eq('role', 'procurement_manager')

  for (const pm of pms ?? []) {
    await createNotification({
      orgId: evaluation.org_id,
      recipientId: pm.id,
      type: 'scoring_complete',
      title: 'Scoring complete',
      body: `Scoring complete for ${rfp?.title ?? 'your RFP'}.`,
      entityType: 'rfp',
      entityId: evaluation.rfp_id,
    })
  }

  return NextResponse.json(
    { evaluation: updatedEvaluation, errors, submissionIds: scoredSubmissionIds },
    { status: 200 }
  )
}
