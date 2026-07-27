import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id, org_id, company_name')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const { data: entry } = await supabase
    .from('rfp_vendor_entries')
    .select('id, status')
    .eq('rfp_id', params.id)
    .eq('vendor_account_id', vendorAccount.id)
    .single()

  if (!entry) {
    return NextResponse.json({ error: 'You are not invited to this RFP', code: 'forbidden' }, { status: 403 })
  }

  const admin = createAdminClient()
  const [{ data: rfp }, { data: org }, { data: submission }] = await Promise.all([
    admin.from('rfps').select('title, description, submission_deadline').eq('id', params.id).single(),
    admin.from('organisations').select('name').eq('id', vendorAccount.org_id).single(),
    supabase
      .from('submissions')
      .select('id, status, submitted_at')
      .eq('rfp_id', params.id)
      .eq('vendor_account_id', vendorAccount.id)
      .maybeSingle(),
  ])

  let documents: { id: string; file_name: string; file_size_bytes: number; extraction_status: string }[] = []
  if (submission) {
    const { data } = await supabase
      .from('documents')
      .select('id, file_name, file_size_bytes, extraction_status')
      .eq('submission_id', submission.id)
    documents = data ?? []
  }

  return NextResponse.json(
    {
      title: rfp?.title ?? '',
      description: rfp?.description ?? '',
      submissionDeadline: rfp?.submission_deadline ?? null,
      orgName: org?.name ?? '',
      vendorStatus: entry.status,
      submission,
      documents,
    },
    { status: 200 }
  )
}
