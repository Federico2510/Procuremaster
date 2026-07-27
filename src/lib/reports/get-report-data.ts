import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import type { ReportData, ReportVendor } from '@/lib/queries/evaluation'

export class ReportDataError extends Error {
  code: string
  status: number
  constructor(message: string, code: string, status: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

export async function getReportData(
  supabase: SupabaseClient<Database>,
  rfpId: string
): Promise<ReportData> {
  const [rfpResult, evaluationResult, submissionsResult] = await Promise.all([
    supabase.from('rfps').select('id, title').eq('id', rfpId).single(),
    supabase.from('evaluations').select('*').eq('rfp_id', rfpId).single(),
    supabase
      .from('submissions')
      .select('vendor_account_id, documents(raw_extraction, extraction_status, compliance_flags(severity))')
      .eq('rfp_id', rfpId),
  ])

  const { data: rfp, error: rfpError } = rfpResult
  if (rfpError || !rfp) {
    throw new ReportDataError('RFP not found', 'not_found', 404)
  }

  const { data: evaluation, error: evaluationError } = evaluationResult
  if (evaluationError || !evaluation) {
    throw new ReportDataError('Evaluation not found', 'not_found', 404)
  }

  if (evaluation.scoring_run_count === 0) {
    throw new ReportDataError('Vendors have not been scored yet', 'not_scored', 400)
  }

  const { data: submissions, error: submissionsError } = submissionsResult
  if (submissionsError) {
    throw new ReportDataError(submissionsError.message, 'fetch_failed', 400)
  }

  const [criteriaResult, scoresResult] = await Promise.all([
    supabase
      .from('evaluation_criteria')
      .select('id, name, weight, sort_order')
      .eq('evaluation_id', evaluation.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('vendor_scores')
      .select(
        'vendor_account_id, criterion_id, ai_score, ai_reasoning, override_score, effective_score, vendor_accounts(company_name)'
      )
      .eq('evaluation_id', evaluation.id)
      .eq('scoring_run', evaluation.scoring_run_count),
  ])

  const { data: criteria, error: criteriaError } = criteriaResult
  if (criteriaError) {
    throw new ReportDataError(criteriaError.message, 'fetch_failed', 400)
  }

  const { data: scores, error: scoresError } = scoresResult
  if (scoresError) {
    throw new ReportDataError(scoresError.message, 'fetch_failed', 400)
  }

  const vendorMap = new Map<string, ReportVendor>()

  for (const score of scores ?? []) {
    const criterion = criteria?.find((c) => c.id === score.criterion_id)
    if (!criterion) continue
    const vendorId = score.vendor_account_id
    const existing = vendorMap.get(vendorId)
    const companyName = score.vendor_accounts?.company_name ?? 'Unknown Vendor'
    const scoreEntry = {
      criterionId: criterion.id,
      criterionName: criterion.name,
      weight: criterion.weight,
      aiScore: score.ai_score,
      aiReasoning: score.ai_reasoning,
      overrideScore: score.override_score,
      effectiveScore: score.effective_score,
    }
    if (existing) {
      existing.scores.push(scoreEntry)
      existing.weightedScore += ((score.effective_score ?? 0) * criterion.weight) / 100
    } else {
      vendorMap.set(vendorId, {
        vendorAccountId: vendorId,
        companyName,
        scores: [scoreEntry],
        weightedScore: ((score.effective_score ?? 0) * criterion.weight) / 100,
        complianceFlags: { high: 0, medium: 0, low: 0, total: 0 },
        keyTerms: {},
      })
    }
  }

  for (const submission of submissions ?? []) {
    const vendor = vendorMap.get(submission.vendor_account_id)
    if (!vendor) continue

    for (const doc of submission.documents) {
      for (const flag of doc.compliance_flags) {
        vendor.complianceFlags.total += 1
        if (flag.severity === 'high') vendor.complianceFlags.high += 1
        else if (flag.severity === 'medium') vendor.complianceFlags.medium += 1
        else vendor.complianceFlags.low += 1
      }

      if (doc.extraction_status === 'extracted' && doc.raw_extraction) {
        const raw = doc.raw_extraction as Record<string, unknown>
        for (const [key, value] of Object.entries(raw)) {
          if (value !== null && value !== undefined) vendor.keyTerms[key] = value
        }
      }
    }
  }

  const vendors = Array.from(vendorMap.values()).sort((a, b) => b.weightedScore - a.weightedScore)

  return { rfp, evaluation, criteria: criteria ?? [], vendors }
}
