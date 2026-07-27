import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { vendorSignupSchema, vendorLoginSchema } from '@/lib/schemas/vendor-auth'

// vendor_invites is only readable by PMs under RLS (org-scoped) — an
// unauthenticated vendor clicking an email link has no session yet, so
// token lookup must go through the admin client. The token itself acts as
// the authorization here, and every field returned below is explicitly
// selected to avoid leaking anything beyond what App Flow's invite page shows.
async function loadInvite(token: string) {
  const admin = createAdminClient()

  const { data: invite } = await admin
    .from('vendor_invites')
    .select('id, status, expires_at, vendor_account_id, rfp_id, org_id')
    .eq('token', token)
    .single()

  if (!invite) return { invite: null, expired: true } as const

  const isExpired = invite.status !== 'pending' || new Date(invite.expires_at) < new Date()
  if (isExpired) return { invite: null, expired: true } as const

  return { invite, expired: false } as const
}

export async function GET(_request: Request, { params }: { params: { token: string } }) {
  const { invite, expired } = await loadInvite(params.token)

  if (expired || !invite) {
    return NextResponse.json({ error: 'This invite link has expired or is no longer valid', code: 'expired' }, { status: 410 })
  }

  const admin = createAdminClient()

  const [{ data: vendorAccount }, { data: rfp }, { data: org }] = await Promise.all([
    admin
      .from('vendor_accounts')
      .select('company_name, email, auth_user_id')
      .eq('id', invite.vendor_account_id)
      .single(),
    admin.from('rfps').select('title').eq('id', invite.rfp_id).single(),
    admin.from('organisations').select('name').eq('id', invite.org_id).single(),
  ])

  return NextResponse.json(
    {
      orgName: org?.name ?? '',
      rfpTitle: rfp?.title ?? '',
      companyName: vendorAccount?.company_name ?? '',
      email: vendorAccount?.email ?? '',
      hasAccount: !!vendorAccount?.auth_user_id,
    },
    { status: 200 }
  )
}

export async function POST(request: Request, { params }: { params: { token: string } }) {
  const { invite, expired } = await loadInvite(params.token)

  if (expired || !invite) {
    return NextResponse.json({ error: 'This invite link has expired or is no longer valid', code: 'expired' }, { status: 410 })
  }

  const admin = createAdminClient()
  const { data: vendorAccount } = await admin
    .from('vendor_accounts')
    .select('id, email, auth_user_id')
    .eq('id', invite.vendor_account_id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const body = await request.json()
  const supabase = createClient()

  if (vendorAccount.auth_user_id) {
    // Vendor already has an account (accepted a previous invite in this org) — sign in.
    const parsed = vendorLoginSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
        { status: 400 }
      )
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: vendorAccount.email,
      password: parsed.data.password,
    })

    if (signInError) {
      return NextResponse.json({ error: 'Incorrect password', code: 'invalid_credentials' }, { status: 401 })
    }
  } else {
    // First invite for this vendor — create their account.
    const parsed = vendorSignupSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
        { status: 400 }
      )
    }
    const { fullName, companyName, password } = parsed.data

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: vendorAccount.email,
      password,
      email_confirm: true,
    })

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? 'Could not create account', code: 'create_failed' },
        { status: 400 }
      )
    }

    const { error: linkError } = await admin
      .from('vendor_accounts')
      .update({ auth_user_id: created.user.id, is_active: true, contact_name: fullName, company_name: companyName })
      .eq('id', vendorAccount.id)

    if (linkError) {
      return NextResponse.json({ error: linkError.message, code: 'link_failed' }, { status: 400 })
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: vendorAccount.email,
      password,
    })

    if (signInError) {
      return NextResponse.json({ error: signInError.message, code: 'signin_failed' }, { status: 400 })
    }
  }

  await admin
    .from('vendor_invites')
    .update({ status: 'accepted', accepted_at: new Date().toISOString() })
    .eq('id', invite.id)

  return NextResponse.json({ rfpId: invite.rfp_id }, { status: 200 })
}
