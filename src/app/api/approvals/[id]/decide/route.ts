import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { decideApprovalSchema } from '@/lib/schemas/approval'
import { createNotification } from '@/lib/notifications/create-notification'
import { logActivity } from '@/lib/activity'
import { resend, RESEND_FROM_EMAIL } from '@/lib/resend'
import ApprovalDecisionEmail from '@/emails/approval-decision'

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

  if (appMetadata.role !== 'finance_approver') {
    return NextResponse.json(
      { error: 'Only the Finance Approver can decide on approval requests', code: 'forbidden' },
      { status: 403 }
    )
  }

  const { data: approval, error: fetchError } = await supabase
    .from('approval_requests')
    .select('id, rfp_id, submitted_by, submitted_to, status, rfps(title), vendor_accounts(company_name)')
    .eq('id', params.id)
    .single()

  if (fetchError || !approval) {
    return NextResponse.json({ error: 'Approval request not found', code: 'not_found' }, { status: 404 })
  }

  if (approval.submitted_to !== user.id) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }
  if (approval.status !== 'pending') {
    return NextResponse.json(
      { error: 'This approval request has already been decided', code: 'already_decided' },
      { status: 409 }
    )
  }

  const body = await request.json()
  const parsed = decideApprovalSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const isApproved = parsed.data.decision === 'approved'
  const rejectionReason = parsed.data.decision === 'rejected' ? parsed.data.rejectionReason : null

  const { data: updated, error: updateError } = await supabase
    .from('approval_requests')
    .update({
      status: parsed.data.decision,
      decision_comment: parsed.data.comment,
      rejection_reason: rejectionReason,
      decided_by: user.id,
      decided_at: new Date().toISOString(),
    })
    .eq('id', approval.id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message, code: 'update_failed' }, { status: 400 })
  }

  // The approval_creates_contract trigger handles contract creation and
  // rfp_vendor_entries status on approve — this route only needs to move the
  // RFP-level status forward (or back, on reject) to match. rfps RLS only
  // grants write access to PMs, but this update is performed by the FA
  // deciding, so it must go through the admin client.
  const admin = createAdminClient()
  await admin
    .from('rfps')
    .update({ status: isApproved ? 'contracted' : 'shortlisted' })
    .eq('id', approval.rfp_id)

  const approvalUrl = `${new URL(request.url).origin}/approvals/${approval.id}`
  const rfpTitle = approval.rfps?.title ?? 'RFP'
  const vendorName = approval.vendor_accounts?.company_name ?? 'Vendor'

  await logActivity({
    orgId: appMetadata.org_id!,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'approval_request',
    entityId: approval.id,
    action: `approval.${parsed.data.decision}`,
    description: `${rfpTitle} (${vendorName}) was ${parsed.data.decision}: ${parsed.data.comment}`,
    beforeState: { status: 'pending' },
    afterState: { status: parsed.data.decision, comment: parsed.data.comment },
    metadata: { rfpId: approval.rfp_id },
  })

  await createNotification({
    orgId: appMetadata.org_id!,
    recipientId: approval.submitted_by,
    type: 'approval_decided',
    title: `Approval request ${parsed.data.decision}`,
    body: `Your submission for "${rfpTitle}" (${vendorName}) was ${parsed.data.decision}.`,
    entityType: 'approval_request',
    entityId: approval.id,
  })

  try {
    const { data: authUser } = await admin.auth.admin.getUserById(approval.submitted_by)
    const pmEmail = authUser?.user?.email

    if (pmEmail) {
      await resend.emails.send({
        from: RESEND_FROM_EMAIL,
        to: pmEmail,
        subject: `Approval ${parsed.data.decision}: ${rfpTitle}`,
        react: ApprovalDecisionEmail({
          rfpTitle,
          vendorName,
          decision: parsed.data.decision,
          comment: parsed.data.comment,
          ...(rejectionReason ? { rejectionReason } : {}),
          approvalUrl,
        }),
      })
    }
  } catch {
    // Email delivery failure shouldn't block the decision from being recorded.
  }

  return NextResponse.json({ approval: updated }, { status: 200 })
}
