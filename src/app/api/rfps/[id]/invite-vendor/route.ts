import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { vendorInviteSchema } from '@/lib/schemas/vendor-invite'
import { resend, RESEND_FROM_EMAIL } from '@/lib/resend'
import VendorInviteEmail from '@/emails/vendor-invite'
import { logActivity } from '@/lib/activity'

export async function POST(request: Request, { params }: { params: { id: string } }) {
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

  if (appMetadata.role !== 'procurement_manager' || !appMetadata.org_id) {
    return NextResponse.json(
      { error: 'Only Procurement Managers can invite vendors', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = vendorInviteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }
  const { email, companyName, personalMessage } = parsed.data
  const orgId = appMetadata.org_id

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .select('title')
    .eq('id', params.id)
    .single()
  if (rfpError || !rfp) {
    return NextResponse.json({ error: 'RFP not found', code: 'not_found' }, { status: 404 })
  }

  // Vendor accounts are unique per (org, email) at the DB level — reuse an
  // existing vendor_account for this org if this vendor has been invited to
  // a previous RFP, rather than trying to create a duplicate row.
  const { data: existingVendor } = await supabase
    .from('vendor_accounts')
    .select('id')
    .eq('org_id', orgId)
    .ilike('email', email)
    .eq('is_deleted', false)
    .maybeSingle()

  let vendorAccountId = existingVendor?.id

  if (!vendorAccountId) {
    const { data: newVendor, error: vendorError } = await supabase
      .from('vendor_accounts')
      .insert({ org_id: orgId, company_name: companyName, contact_name: companyName, email })
      .select('id')
      .single()

    if (vendorError || !newVendor) {
      return NextResponse.json(
        { error: vendorError?.message ?? 'Could not create vendor', code: 'create_failed' },
        { status: 400 }
      )
    }
    vendorAccountId = newVendor.id
  }

  const { data: existingEntry } = await supabase
    .from('rfp_vendor_entries')
    .select('id')
    .eq('rfp_id', params.id)
    .eq('vendor_account_id', vendorAccountId)
    .maybeSingle()

  if (existingEntry) {
    return NextResponse.json(
      { error: 'This vendor has already been invited to this RFP', code: 'duplicate_invite' },
      { status: 409 }
    )
  }

  const { data: entry, error: entryError } = await supabase
    .from('rfp_vendor_entries')
    .insert({ org_id: orgId, rfp_id: params.id, vendor_account_id: vendorAccountId, status: 'invited' })
    .select('id')
    .single()

  if (entryError || !entry) {
    return NextResponse.json({ error: entryError?.message ?? 'Could not invite vendor', code: 'create_failed' }, { status: 400 })
  }

  await logActivity({
    orgId,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'rfp_vendor_entry',
    entityId: entry.id,
    action: 'vendor.invited',
    description: `${companyName} was invited to "${rfp.title}"`,
    metadata: { rfpId: params.id },
  })

  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString()

  const { error: inviteError } = await supabase.from('vendor_invites').insert({
    org_id: orgId,
    rfp_id: params.id,
    vendor_account_id: vendorAccountId,
    invited_by: user.id,
    token,
    personal_message: personalMessage ?? null,
    expires_at: expiresAt,
  })

  if (inviteError) {
    return NextResponse.json({ error: inviteError.message, code: 'create_failed' }, { status: 400 })
  }

  const { data: org } = await supabase.from('organisations').select('name').eq('id', orgId).single()
  const inviteUrl = `${new URL(request.url).origin}/vendor/invite/${token}`

  try {
    await resend.emails.send({
      from: RESEND_FROM_EMAIL,
      to: email,
      subject: `${org?.name ?? 'A company'} has invited you to submit a proposal`,
      react: VendorInviteEmail({
        orgName: org?.name ?? 'A company',
        rfpTitle: rfp.title,
        ...(personalMessage ? { personalMessage } : {}),
        inviteUrl,
      }),
    })
  } catch {
    // Email delivery failure shouldn't block the invite record from existing —
    // the PM can be alerted via the UI, but the invite itself already succeeded.
  }

  return NextResponse.json({ success: true, vendorAccountId }, { status: 201 })
}
