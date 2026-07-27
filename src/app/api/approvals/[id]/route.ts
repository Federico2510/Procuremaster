import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { getReportData, ReportDataError } from '@/lib/reports/get-report-data'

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

  if (
    appMetadata.role !== 'procurement_manager' &&
    appMetadata.role !== 'finance_approver' &&
    appMetadata.role !== 'department_head'
  ) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: approval, error } = await supabase
    .from('approval_requests')
    .select(
      '*, rfps(title), vendor_accounts(company_name), submitter:profiles!submitted_by(full_name), approver:profiles!submitted_to(full_name)'
    )
    .eq('id', params.id)
    .single()

  if (error || !approval) {
    return NextResponse.json({ error: 'Approval request not found', code: 'not_found' }, { status: 404 })
  }

  if (appMetadata.role === 'finance_approver' && approval.submitted_to !== user.id) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }
  if (appMetadata.role === 'procurement_manager' && approval.submitted_by !== user.id) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: escalatedFlags } = await supabase
    .from('compliance_flags')
    .select('*, documents(submission_id, submissions(rfp_id, vendor_account_id))')
    .eq('status', 'escalated')

  const escalated = (escalatedFlags ?? []).filter(
    (f) =>
      f.documents?.submissions?.rfp_id === approval.rfp_id &&
      f.documents?.submissions?.vendor_account_id === approval.vendor_account_id
  )

  let report = null
  try {
    report = await getReportData(supabase, approval.rfp_id)
  } catch (err) {
    if (!(err instanceof ReportDataError)) throw err
  }

  return NextResponse.json({ approval, escalatedFlags: escalated, report }, { status: 200 })
}
