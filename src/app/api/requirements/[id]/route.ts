import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { updateRequirementSchema } from '@/lib/schemas/requirement'
import type { Database } from '@/types/database'

type RequirementUpdate = Database['public']['Tables']['requirements']['Update']

export async function GET(_request: Request, { params }: { params: { id: string } }) {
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

  const { data: requirement, error } = await supabase
    .from('requirements')
    .select('*, profiles(full_name)')
    .eq('id', params.id)
    .eq('is_deleted', false)
    .single()

  if (error || !requirement) {
    return NextResponse.json({ error: 'Requirement not found', code: 'not_found' }, { status: 404 })
  }

  if (appMetadata.role === 'department_head' && requirement.raised_by !== user.id) {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  let linkedRfp: { id: string; title: string; status: string } | null = null
  if (requirement.linked_rfp_id) {
    const { data: rfp } = await supabase
      .from('rfps')
      .select('id, title, status')
      .eq('id', requirement.linked_rfp_id)
      .single()
    linkedRfp = rfp
  }

  return NextResponse.json({ requirement, linkedRfp }, { status: 200 })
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

  const { data: requirement, error: fetchError } = await supabase
    .from('requirements')
    .select('id, raised_by, status')
    .eq('id', params.id)
    .single()

  if (fetchError || !requirement) {
    return NextResponse.json({ error: 'Requirement not found', code: 'not_found' }, { status: 404 })
  }

  if (appMetadata.role === 'department_head') {
    if (requirement.raised_by !== user.id) {
      return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
    }
    if (requirement.status !== 'draft' && requirement.status !== 'submitted') {
      return NextResponse.json(
        { error: 'This requirement can no longer be edited', code: 'locked' },
        { status: 400 }
      )
    }
  } else if (appMetadata.role !== 'procurement_manager') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = updateRequirementSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { title, description, department, budgetEstimate, requiredBy, priority, status } = parsed.data
  const updatePayload: RequirementUpdate = {}
  if (title !== undefined) updatePayload.title = title
  if (description !== undefined) updatePayload.description = description
  if (department !== undefined) updatePayload.department = department
  if (budgetEstimate !== undefined) updatePayload.budget_estimate = budgetEstimate
  if (requiredBy !== undefined) updatePayload.required_by = requiredBy
  if (priority !== undefined) updatePayload.priority = priority
  if (status !== undefined) updatePayload.status = status

  const { data, error } = await supabase
    .from('requirements')
    .update(updatePayload)
    .eq('id', params.id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'update_failed' }, { status: 400 })
  }

  return NextResponse.json({ requirement: data }, { status: 200 })
}
