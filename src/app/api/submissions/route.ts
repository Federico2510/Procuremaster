import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data, error } = await supabase.from('submissions').select('*')

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ submissions: data }, { status: 200 })
}

export async function POST(request: Request) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { rfpId } = await request.json()
  if (!rfpId) {
    return NextResponse.json({ error: 'rfpId is required', code: 'validation_error' }, { status: 400 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id, org_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const { data: entry } = await supabase
    .from('rfp_vendor_entries')
    .select('id')
    .eq('rfp_id', rfpId)
    .eq('vendor_account_id', vendorAccount.id)
    .single()

  if (!entry) {
    return NextResponse.json({ error: 'You are not invited to this RFP', code: 'forbidden' }, { status: 403 })
  }

  // Get-or-create: a submission may already exist for this vendor+RFP.
  const { data: existing } = await supabase
    .from('submissions')
    .select('*')
    .eq('rfp_id', rfpId)
    .eq('vendor_account_id', vendorAccount.id)
    .maybeSingle()

  if (existing) {
    return NextResponse.json({ submission: existing }, { status: 200 })
  }

  const { data: created, error } = await supabase
    .from('submissions')
    .insert({
      org_id: vendorAccount.org_id,
      rfp_id: rfpId,
      vendor_account_id: vendorAccount.id,
      rfp_vendor_entry_id: entry.id,
    })
    .select()
    .single()

  if (error) {
    // Concurrent requests (e.g. two tabs) can both pass the "existing" check
    // above before either insert commits — the unique (rfp_id,
    // vendor_account_id) constraint then rejects the second insert. Treat
    // that race as success and return the row the other request created,
    // rather than surfacing a spurious error to the client.
    if (error.code === '23505') {
      const { data: raceWinner } = await supabase
        .from('submissions')
        .select('*')
        .eq('rfp_id', rfpId)
        .eq('vendor_account_id', vendorAccount.id)
        .single()
      if (raceWinner) {
        return NextResponse.json({ submission: raceWinner }, { status: 200 })
      }
    }
    return NextResponse.json({ error: error.message, code: 'create_failed' }, { status: 400 })
  }

  return NextResponse.json({ submission: created }, { status: 201 })
}
