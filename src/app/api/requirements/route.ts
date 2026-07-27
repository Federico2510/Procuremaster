import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { requirementSchema } from '@/lib/schemas/requirement'
import { createNotification } from '@/lib/notifications/create-notification'
import { logActivity } from '@/lib/activity'
import type { Database } from '@/types/database'

type RequirementInsert = Database['public']['Tables']['requirements']['Insert']
type RequirementStatus = Database['public']['Enums']['requirement_status']
const REQUIREMENT_STATUSES: RequirementStatus[] = [
  'draft',
  'submitted',
  'in_progress',
  'vendor_selected',
  'closed',
]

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

  if (appMetadata.role !== 'procurement_manager' && appMetadata.role !== 'department_head') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const statusParam = searchParams.get('status')

  let query = supabase
    .from('requirements')
    .select('*, profiles(full_name)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })

  // DHs only ever see their own requirements — PM sees the whole org's.
  if (appMetadata.role === 'department_head') {
    query = query.eq('raised_by', user.id)
  }

  if (statusParam && REQUIREMENT_STATUSES.includes(statusParam as RequirementStatus)) {
    query = query.eq('status', statusParam as RequirementStatus)
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ requirements: data }, { status: 200 })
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

  if (appMetadata.role !== 'department_head') {
    return NextResponse.json(
      { error: 'Only Department Heads can submit requirements', code: 'forbidden' },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = requirementSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { title, description, department, budgetEstimate, requiredBy, priority, status } = parsed.data

  const payload: RequirementInsert = {
    org_id: appMetadata.org_id!,
    raised_by: user.id,
    title,
    description,
    department,
    priority,
    status,
    budget_estimate: budgetEstimate ?? null,
    required_by: requiredBy ?? null,
  }

  const { data, error } = await supabase.from('requirements').insert(payload).select().single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'create_failed' }, { status: 400 })
  }

  await logActivity({
    orgId: appMetadata.org_id!,
    actorId: user.id,
    actorType: 'profile',
    entityType: 'requirement',
    entityId: data.id,
    action: `requirement.${status}`,
    description: `${title} was ${status === 'submitted' ? 'submitted' : 'saved as draft'}`,
  })

  if (status === 'submitted') {
    const { data: pms } = await supabase
      .from('profiles')
      .select('id')
      .eq('org_id', appMetadata.org_id!)
      .eq('role', 'procurement_manager')

    for (const pm of pms ?? []) {
      await createNotification({
        orgId: appMetadata.org_id!,
        recipientId: pm.id,
        type: 'requirement_submitted',
        title: 'New requirement submitted',
        body: `A new requirement "${title}" was submitted for ${department}.`,
        entityType: 'requirement',
        entityId: data.id,
      })
    }
  }

  return NextResponse.json({ requirement: data }, { status: 201 })
}
