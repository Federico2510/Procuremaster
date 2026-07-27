import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { teamInviteBatchSchema } from '@/lib/schemas/team-invite'

export async function POST(request: Request) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  // user.app_metadata reflects raw_app_meta_data, not the hook-injected
  // claims — decode the actual session JWT to read role/org_id.
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const appMetadata = session ? decodeAppMetadata(session.access_token) : {}

  if (appMetadata.role !== 'procurement_manager') {
    return NextResponse.json({ error: 'Only Procurement Managers can invite team members', code: 'forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = teamInviteBatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const results: { email: string; success: boolean; error: string | undefined }[] = []

  for (const invite of parsed.data.invites) {
    const { error } = await admin.auth.admin.inviteUserByEmail(invite.email, {
      data: { role: invite.role, org_id: appMetadata.org_id },
      redirectTo: `${new URL(request.url).origin}/reset-password/confirm`,
    })

    results.push({ email: invite.email, success: !error, error: error?.message })
  }

  return NextResponse.json({ results }, { status: 200 })
}
