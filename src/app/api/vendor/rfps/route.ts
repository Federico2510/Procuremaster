import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id, org_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  // RLS lets a vendor read their own rfp_vendor_entries rows directly.
  const { data: entries } = await supabase
    .from('rfp_vendor_entries')
    .select('id, rfp_id, status, created_at')
    .eq('vendor_account_id', vendorAccount.id)
    .order('created_at', { ascending: false })

  if (!entries || entries.length === 0) {
    return NextResponse.json({ rfps: [] }, { status: 200 })
  }

  // Vendors have no RLS access to rfps directly (Backend Schema 5.4) — the
  // admin client fetches only the specific, already-authorized RFP ids with
  // an explicit safe field list (never scores, notes, or other vendors).
  const admin = createAdminClient()
  const rfpIds = entries.map((e) => e.rfp_id)
  const { data: rfps } = await admin
    .from('rfps')
    .select('id, title, submission_deadline')
    .in('id', rfpIds)

  const { data: org } = await admin
    .from('organisations')
    .select('name')
    .eq('id', vendorAccount.org_id)
    .single()

  const rfpMap = new Map((rfps ?? []).map((r) => [r.id, r]))

  const result = entries.map((entry) => {
    const rfp = rfpMap.get(entry.rfp_id)
    return {
      entryId: entry.id,
      rfpId: entry.rfp_id,
      title: rfp?.title ?? 'Untitled RFP',
      orgName: org?.name ?? '',
      submissionDeadline: rfp?.submission_deadline ?? null,
      status: entry.status,
    }
  })

  return NextResponse.json({ rfps: result }, { status: 200 })
}
