import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { rfpSchema, rfpStatusSchema } from '@/lib/schemas/rfp'

export async function GET(request: Request) {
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

  if (appMetadata.user_type !== 'internal') {
    // RLS already blocks vendors from reading any rows here, but that
    // silently returns an empty list with 200 — reject explicitly so a
    // wrong-role request never looks like a successful, if empty, response.
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const statusParam = rfpStatusSchema.safeParse(searchParams.get('status'))
  const department = searchParams.get('department')
  const search = searchParams.get('search')
  const limit = searchParams.get('limit')

  let query = supabase
    .from('rfps')
    .select('*, rfp_vendor_entries(count)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })

  if (statusParam.success) query = query.eq('status', statusParam.data)
  if (department) query = query.eq('department', department)
  if (search) query = query.ilike('title', `%${search}%`)
  if (limit) query = query.limit(Number(limit))

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  const rfps = data.map((rfp) => ({
    ...rfp,
    vendor_count: rfp.rfp_vendor_entries?.[0]?.count ?? 0,
    rfp_vendor_entries: undefined,
  }))

  return NextResponse.json({ rfps }, { status: 200 })
}

export async function POST(request: Request) {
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
      { error: 'Only Procurement Managers can create RFPs', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = rfpSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { title, description, department, budgetMin, budgetMax, submissionDeadline } = parsed.data

  const { data, error } = await supabase
    .from('rfps')
    .insert({
      org_id: appMetadata.org_id!,
      created_by: user.id,
      title,
      description,
      department,
      budget_min: budgetMin ?? null,
      budget_max: budgetMax ?? null,
      submission_deadline: submissionDeadline,
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'create_failed' }, { status: 400 })
  }

  return NextResponse.json({ rfp: data }, { status: 201 })
}
