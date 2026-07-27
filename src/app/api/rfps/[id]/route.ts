import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { updateRfpSchema } from '@/lib/schemas/rfp'
import { logActivity } from '@/lib/activity'
import type { Database } from '@/types/database'

type RfpUpdate = Database['public']['Tables']['rfps']['Update']

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .select('*')
    .eq('id', params.id)
    .single()

  if (rfpError || !rfp) {
    return NextResponse.json({ error: 'RFP not found', code: 'not_found' }, { status: 404 })
  }

  const { data: vendorEntries, error: vendorError } = await supabase
    .from('rfp_vendor_entries')
    .select('id, status, is_shortlisted, created_at, vendor_accounts(id, company_name, contact_name, email)')
    .eq('rfp_id', params.id)
    .order('created_at', { ascending: true })

  if (vendorError) {
    return NextResponse.json({ error: vendorError.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ rfp, vendors: vendorEntries }, { status: 200 })
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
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
    return NextResponse.json(
      { error: 'Only Procurement Managers can update RFPs', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = updateRfpSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data: existing } = await supabase.from('rfps').select('*').eq('id', params.id).single()

  const { title, description, department, status, budgetMin, budgetMax, submissionDeadline } = parsed.data
  const updatePayload: RfpUpdate = {}
  if (title !== undefined) updatePayload.title = title
  if (description !== undefined) updatePayload.description = description
  if (department !== undefined) updatePayload.department = department
  if (status !== undefined) updatePayload.status = status
  if (budgetMin !== undefined) updatePayload.budget_min = budgetMin
  if (budgetMax !== undefined) updatePayload.budget_max = budgetMax
  if (submissionDeadline !== undefined) updatePayload.submission_deadline = submissionDeadline

  const { data, error } = await supabase
    .from('rfps')
    .update(updatePayload)
    .eq('id', params.id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'update_failed' }, { status: 400 })
  }

  if (existing && status !== undefined && status !== existing.status) {
    await logActivity({
      orgId: data.org_id,
      actorId: user.id,
      actorType: 'profile',
      entityType: 'rfp',
      entityId: data.id,
      action: 'rfp.status_changed',
      description: `${data.title} moved from ${existing.status} to ${status}`,
      beforeState: { status: existing.status },
      afterState: { status },
    })
  }

  return NextResponse.json({ rfp: data }, { status: 200 })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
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
    return NextResponse.json(
      { error: 'Only Procurement Managers can archive RFPs', code: 'forbidden' },
      { status: 403 }
    )
  }

  const { error } = await supabase.from('rfps').update({ is_deleted: true }).eq('id', params.id)

  if (error) {
    return NextResponse.json({ error: error.message, code: 'delete_failed' }, { status: 400 })
  }

  return NextResponse.json({ success: true }, { status: 200 })
}
