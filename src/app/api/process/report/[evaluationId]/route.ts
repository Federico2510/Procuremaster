import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { generateJson } from '@/lib/gemini/client'
import { reportPrompt, type ReportVendorSummary } from '@/lib/gemini/prompts'
import { createNotification } from '@/lib/notifications/create-notification'
import { getReportData, ReportDataError } from '@/lib/reports/get-report-data'

type ReportResult = {
  executiveSummary: string
  recommendedVendor: string
  recommendationRationale: string
  vendorAnalysis: { vendorName: string; strengths: string; weaknesses: string; riskNotes: string }[]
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
    .select('id, rfp_id, scoring_run_count, status')
    .eq('id', params.evaluationId)
    .single()

  if (evaluationError || !evaluation) {
    return NextResponse.json({ error: 'Evaluation not found', code: 'not_found' }, { status: 404 })
  }

  if (evaluation.scoring_run_count === 0) {
    return NextResponse.json(
      { error: 'Vendors must be scored before a report can be generated', code: 'not_scored' },
      { status: 400 }
    )
  }

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .select('title, requirement_id, org_id')
    .eq('id', evaluation.rfp_id)
    .single()

  if (rfpError || !rfp) {
    return NextResponse.json({ error: 'RFP not found', code: 'not_found' }, { status: 404 })
  }

  let vendors
  try {
    ;({ vendors } = await getReportData(supabase, evaluation.rfp_id))
  } catch (err) {
    if (err instanceof ReportDataError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status })
    }
    throw err
  }

  if (vendors.length === 0) {
    return NextResponse.json(
      { error: 'No vendor scores available to generate a report', code: 'no_scores' },
      { status: 400 }
    )
  }

  const vendorSummaries: ReportVendorSummary[] = vendors.map((v) => ({
    vendorName: v.companyName,
    weightedScore: v.weightedScore,
    complianceFlags: v.complianceFlags,
    criteria: v.scores.map((s) => ({
      name: s.criterionName,
      weight: s.weight,
      score: s.effectiveScore,
      reasoning: s.aiReasoning,
    })),
    keyTerms: v.keyTerms,
  }))

  try {
    const report = await generateJson<ReportResult>(reportPrompt(rfp.title, vendorSummaries))

    const { data: updatedEvaluation, error: updateError } = await supabase
      .from('evaluations')
      .update({
        status: 'report_generated',
        report_executive_summary: report.executiveSummary,
        report_recommendation: `${report.recommendedVendor} — ${report.recommendationRationale}`,
        report_vendor_analysis: report.vendorAnalysis,
        report_generated_at: new Date().toISOString(),
      })
      .eq('id', evaluation.id)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
    }

    if (rfp.requirement_id) {
      const { data: requirement } = await supabase
        .from('requirements')
        .select('raised_by')
        .eq('id', rfp.requirement_id)
        .single()

      if (requirement) {
        await createNotification({
          orgId: rfp.org_id,
          recipientId: requirement.raised_by,
          type: 'evaluation_ready',
          title: 'Evaluation ready for review',
          body: `The comparison report for "${rfp.title}" is ready for your review.`,
          entityType: 'rfp',
          entityId: evaluation.rfp_id,
        })
      }
    }

    return NextResponse.json({ evaluation: updatedEvaluation }, { status: 200 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Report generation failed', code: 'ai_error' },
      { status: 502 }
    )
  }
}
