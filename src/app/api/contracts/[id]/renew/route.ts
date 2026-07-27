import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { logActivity } from '@/lib/activity'

export async function POST(_request: Request, { params }: { params: { id: string } }) {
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

  if (appMetadata.role !== 'procurement_manager') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { data: contract, error: contractError } = await supabase
    .from('contracts')
    .select('id, org_id, title, rfp_id, vendor_accounts(company_name), rfps(department)')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (contractError || !contract) {
    return NextResponse.json({ error: 'Contract not found', code: 'not_found' }, { status: 404 })
  }

  const vendorName = contract.vendor_accounts?.company_name ?? 'the current vendor'
  const department = contract.rfps?.department ?? 'General'

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .insert({
      org_id: appMetadata.org_id!,
      created_by: user.id,
      title: `${contract.title.replace(/ — Contract$/, '')} — Renewal`,
      description: `Renewal RFP for the contract with ${vendorName}, expiring soon. Pre-filled from the original contract — invite ${vendorName} (or other vendors) to submit a renewal proposal.`,
      department,
    })
    .select()
    .single()

  if (rfpError) {
    return NextResponse.json({ error: rfpError.message, code: 'create_failed' }, { status: 400 })
  }

  await logActivity({
    orgId: contract.org_id,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'rfp',
    entityId: rfp.id,
    action: 'rfp.created_from_renewal',
    description: `${rfp.title} was created as a renewal of "${contract.title}"`,
    metadata: { sourceContractId: contract.id },
  })

  return NextResponse.json({ rfp }, { status: 201 })
}
