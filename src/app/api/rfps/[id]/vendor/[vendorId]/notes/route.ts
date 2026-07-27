import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

export async function GET(_request: Request, { params }: { params: { id: string; vendorId: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('vendor_notes')
    .select('*, profiles(full_name)')
    .eq('rfp_id', params.id)
    .eq('vendor_account_id', params.vendorId)
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ notes: data }, { status: 200 })
}

const noteSchema = z.object({ noteText: z.string().min(1, 'Note cannot be empty') })

export async function POST(request: Request, { params }: { params: { id: string; vendorId: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: profile } = await supabase.from('profiles').select('org_id').eq('id', user.id).single()
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found', code: 'not_found' }, { status: 404 })
  }

  const body = await request.json()
  const parsed = noteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { data, error } = await supabase
    .from('vendor_notes')
    .insert({
      org_id: profile.org_id,
      rfp_id: params.id,
      vendor_account_id: params.vendorId,
      author_id: user.id,
      note_text: parsed.data.noteText,
    })
    .select('*, profiles(full_name)')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message, code: 'create_failed' }, { status: 400 })
  }

  return NextResponse.json({ note: data }, { status: 201 })
}
