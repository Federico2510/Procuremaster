import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createNotification } from '@/lib/notifications/create-notification'
import { logActivity } from '@/lib/activity'

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select('id, status, vendor_account_id, rfp_vendor_entry_id, org_id, rfp_id')
    .eq('id', params.id)
    .single()

  if (!submission || submission.vendor_account_id !== vendorAccount.id) {
    return NextResponse.json({ error: 'Submission not found', code: 'not_found' }, { status: 404 })
  }

  if (submission.status !== 'in_progress') {
    return NextResponse.json(
      { error: 'This submission has already been submitted', code: 'already_submitted' },
      { status: 409 }
    )
  }

  const { count: documentCount } = await supabase
    .from('documents')
    .select('id', { count: 'exact', head: true })
    .eq('submission_id', submission.id)

  if (!documentCount) {
    return NextResponse.json(
      { error: 'Upload at least one document before submitting', code: 'no_documents' },
      { status: 400 }
    )
  }

  const { error: submissionError } = await supabase
    .from('submissions')
    .update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('id', submission.id)

  if (submissionError) {
    return NextResponse.json({ error: submissionError.message, code: 'update_failed' }, { status: 400 })
  }

  // Vendors have no RLS write policy on rfp_vendor_entries (only PMs do), so
  // this status transition — which is a controlled, ownership-verified side
  // effect of the vendor's own submit action — must go through the admin
  // client. Using the vendor-scoped client here would silently affect 0 rows.
  const admin = createAdminClient()
  const { error: entryError } = await admin
    .from('rfp_vendor_entries')
    .update({ status: 'submitted' })
    .eq('id', submission.rfp_vendor_entry_id)

  if (entryError) {
    return NextResponse.json({ error: entryError.message, code: 'update_failed' }, { status: 400 })
  }

  const [{ data: rfp }, { data: vendor }, { data: pms }] = await Promise.all([
    admin.from('rfps').select('title').eq('id', submission.rfp_id).single(),
    admin.from('vendor_accounts').select('company_name').eq('id', submission.vendor_account_id).single(),
    admin.from('profiles').select('id').eq('org_id', submission.org_id).eq('role', 'procurement_manager'),
  ])

  for (const pm of pms ?? []) {
    await createNotification({
      orgId: submission.org_id,
      recipientId: pm.id,
      type: 'vendor_submitted',
      title: 'Vendor submitted a proposal',
      body: `${vendor?.company_name ?? 'A vendor'} submitted a proposal for "${rfp?.title ?? 'your RFP'}".`,
      entityType: 'rfp',
      entityId: submission.rfp_id,
    })
  }

  await logActivity({
    orgId: submission.org_id,
    actorId: vendorAccount.id,
    actorType: 'vendor',
    entityType: 'rfp_vendor_entry',
    entityId: submission.rfp_vendor_entry_id,
    action: 'submission.submitted',
    description: `${vendor?.company_name ?? 'A vendor'} submitted their proposal for "${rfp?.title ?? 'the RFP'}"`,
    metadata: { rfpId: submission.rfp_id },
  })

  return NextResponse.json({ success: true }, { status: 200 })
}
