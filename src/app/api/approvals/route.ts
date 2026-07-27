import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { createApprovalSchema } from '@/lib/schemas/approval'
import { createNotification } from '@/lib/notifications/create-notification'
import { logActivity } from '@/lib/activity'
import { addBusinessDays } from '@/lib/utils/business-days'
import { resend, RESEND_FROM_EMAIL } from '@/lib/resend'
import ApprovalRequestEmail from '@/emails/approval-request'

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url)
  const scope = searchParams.get('scope') ?? 'pending'

  let query = supabase
    .from('approval_requests')
    .select('*, rfps(title), vendor_accounts(company_name), submitter:profiles!submitted_by(full_name)')
    .order('created_at', { ascending: false })

  if (appMetadata.role === 'finance_approver') {
    query = query.eq('submitted_to', user.id)
  } else if (appMetadata.role === 'procurement_manager') {
    query = query.eq('submitted_by', user.id)
  }
  // Department Head gets org-wide read-only visibility (no ownership filter)
  // — they never submit or decide, so scoping to a specific user makes no
  // sense; RLS already confines this to their own org.

  if (scope === 'pending') query = query.eq('status', 'pending')

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ approvals: data }, { status: 200 })
}

export async function POST(request: Request) {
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
    return NextResponse.json(
      { error: 'Only Procurement Managers can submit approval requests', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = createApprovalSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { rfpId, vendorAccountId } = parsed.data
  const orgId = appMetadata.org_id!

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .select('id, title')
    .eq('id', rfpId)
    .single()

  if (rfpError || !rfp) {
    return NextResponse.json({ error: 'RFP not found', code: 'not_found' }, { status: 404 })
  }

  const { data: evaluation, error: evaluationError } = await supabase
    .from('evaluations')
    .select('id, scoring_run_count')
    .eq('rfp_id', rfpId)
    .single()

  if (evaluationError || !evaluation || evaluation.scoring_run_count === 0) {
    return NextResponse.json(
      { error: 'Vendors must be scored before submitting for approval', code: 'not_scored' },
      { status: 400 }
    )
  }

  const { data: vendorEntry, error: vendorEntryError } = await supabase
    .from('rfp_vendor_entries')
    .select('id, vendor_accounts(company_name)')
    .eq('rfp_id', rfpId)
    .eq('vendor_account_id', vendorAccountId)
    .single()

  if (vendorEntryError || !vendorEntry) {
    return NextResponse.json({ error: 'Vendor is not part of this RFP', code: 'not_found' }, { status: 404 })
  }

  const { data: financeApprover } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('org_id', orgId)
    .eq('role', 'finance_approver')
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (!financeApprover) {
    return NextResponse.json(
      { error: 'No Finance Approver has been set up for this organisation yet', code: 'no_approver' },
      { status: 400 }
    )
  }

  const { data: submitterProfile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const slaDueAt = addBusinessDays(new Date(), 3).toISOString()

  const { data: approval, error: insertError } = await supabase
    .from('approval_requests')
    .insert({
      org_id: orgId,
      rfp_id: rfpId,
      vendor_account_id: vendorAccountId,
      evaluation_id: evaluation.id,
      submitted_by: user.id,
      submitted_to: financeApprover.id,
      sla_due_at: slaDueAt,
    })
    .select()
    .single()

  if (insertError) {
    if (insertError.code === '23505') {
      return NextResponse.json(
        { error: 'An approval request is already pending for this RFP', code: 'already_pending' },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: insertError.message, code: 'create_failed' }, { status: 400 })
  }

  await supabase.from('rfps').update({ status: 'approval_pending' }).eq('id', rfpId)
  await supabase.from('rfp_vendor_entries').update({ status: 'shortlisted' }).eq('id', vendorEntry.id)

  await logActivity({
    orgId,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'approval_request',
    entityId: approval.id,
    action: 'approval.submitted',
    description: `${rfp.title} was submitted for approval (vendor: ${vendorEntry.vendor_accounts?.company_name ?? 'Unknown'})`,
    metadata: { rfpId },
  })

  const approvalUrl = `${new URL(request.url).origin}/approvals/${approval.id}`

  await createNotification({
    orgId,
    recipientId: financeApprover.id,
    type: 'approval_requested',
    title: 'Approval requested',
    body: `${submitterProfile?.full_name ?? 'A Procurement Manager'} submitted "${rfp.title}" for your approval.`,
    entityType: 'approval_request',
    entityId: approval.id,
  })

  try {
    const admin = createAdminClient()
    const { data: authUser } = await admin.auth.admin.getUserById(financeApprover.id)
    const financeApproverEmail = authUser?.user?.email

    if (financeApproverEmail) {
      await resend.emails.send({
        from: RESEND_FROM_EMAIL,
        to: financeApproverEmail,
        subject: `Approval requested: ${rfp.title}`,
        react: ApprovalRequestEmail({
          rfpTitle: rfp.title,
          vendorName: vendorEntry.vendor_accounts?.company_name ?? 'Vendor',
          submittedByName: submitterProfile?.full_name ?? 'A Procurement Manager',
          slaDueAt: new Date(slaDueAt).toLocaleString(),
          approvalUrl,
        }),
      })
    }
  } catch {
    // Email delivery failure shouldn't block the approval request from existing.
  }

  return NextResponse.json({ approval }, { status: 201 })
}
