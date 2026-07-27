import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createNotification } from '@/lib/notifications/create-notification'
import { resend, RESEND_FROM_EMAIL } from '@/lib/resend'
import ApprovalSlaReminderEmail from '@/emails/approval-sla-reminder'

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized', code: 'unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()
  const in24Hours = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

  const { data: dueSoon, error } = await admin
    .from('approval_requests')
    .select('id, org_id, submitted_to, sla_due_at, rfps(title), vendor_accounts(company_name)')
    .eq('status', 'pending')
    .lt('sla_due_at', in24Hours)

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 500 })
  }

  let emailsSent = 0
  for (const approval of dueSoon ?? []) {
    const rfpTitle = approval.rfps?.title ?? 'RFP'
    const vendorName = approval.vendor_accounts?.company_name ?? 'Vendor'
    const approvalUrl = `${new URL(request.url).origin}/approvals/${approval.id}`

    await createNotification({
      orgId: approval.org_id,
      recipientId: approval.submitted_to,
      type: 'approval_sla_warning',
      title: 'Approval decision due soon',
      body: `Your decision on "${rfpTitle}" (${vendorName}) is due by ${new Date(approval.sla_due_at).toLocaleString()}.`,
      entityType: 'approval_request',
      entityId: approval.id,
    })

    try {
      const { data: authUser } = await admin.auth.admin.getUserById(approval.submitted_to)
      const faEmail = authUser?.user?.email
      if (!faEmail) continue

      await resend.emails.send({
        from: RESEND_FROM_EMAIL,
        to: faEmail,
        subject: `Approval decision due soon: ${rfpTitle}`,
        react: ApprovalSlaReminderEmail({
          rfpTitle,
          vendorName,
          slaDueAt: new Date(approval.sla_due_at).toLocaleString(),
          approvalUrl,
        }),
      })
      emailsSent += 1
    } catch {
      // Email delivery failure shouldn't block processing other approvals.
    }
  }

  return NextResponse.json({ dueSoon: dueSoon?.length ?? 0, emailsSent }, { status: 200 })
}
