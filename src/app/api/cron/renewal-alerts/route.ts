import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resend, RESEND_FROM_EMAIL } from '@/lib/resend'
import RenewalAlertEmail from '@/emails/renewal-alert'

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized', code: 'unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  const { data: triggered, error: rpcError } = await admin.rpc('process_contract_renewals')

  if (rpcError) {
    return NextResponse.json({ error: rpcError.message, code: 'rpc_failed' }, { status: 500 })
  }

  let emailsSent = 0
  for (const row of triggered ?? []) {
    if (!row.out_recipient_id) continue

    const { data: contract } = await admin
      .from('contracts')
      .select('title, end_date, vendor_accounts(company_name)')
      .eq('id', row.out_contract_id)
      .single()

    if (!contract) continue

    try {
      const { data: authUser } = await admin.auth.admin.getUserById(row.out_recipient_id)
      const pmEmail = authUser?.user?.email
      if (!pmEmail) continue

      await resend.emails.send({
        from: RESEND_FROM_EMAIL,
        to: pmEmail,
        subject: `Contract renewal approaching: ${contract.title}`,
        react: RenewalAlertEmail({
          contractTitle: contract.title,
          vendorName: contract.vendor_accounts?.company_name ?? 'Unknown vendor',
          endDate: new Date(contract.end_date).toLocaleDateString(),
          daysRemaining: row.out_days_remaining ?? 0,
          contractUrl: `${new URL(request.url).origin}/contracts/${row.out_contract_id}`,
        }),
      })
      emailsSent += 1
    } catch {
      // Email delivery failure shouldn't block processing other contracts.
    }
  }

  return NextResponse.json({ triggered: triggered?.length ?? 0, emailsSent }, { status: 200 })
}
