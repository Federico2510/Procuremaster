import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'

export async function GET(_request: Request, { params }: { params: { id: string; docId: string } }) {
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

  const { data: document, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', params.docId)
    .eq('submission_id', params.id)
    .single()

  if (error || !document) {
    return NextResponse.json({ error: 'Document not found', code: 'not_found' }, { status: 404 })
  }

  return NextResponse.json({ document }, { status: 200 })
}

export async function DELETE(_request: Request, { params }: { params: { id: string; docId: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select('id, status, vendor_account_id')
    .eq('id', params.id)
    .single()

  if (!submission || submission.vendor_account_id !== vendorAccount.id) {
    return NextResponse.json({ error: 'Submission not found', code: 'not_found' }, { status: 404 })
  }

  if (submission.status !== 'in_progress') {
    return NextResponse.json(
      { error: 'This submission has already been locked', code: 'locked' },
      { status: 409 }
    )
  }

  const { data: document } = await supabase
    .from('documents')
    .select('storage_path')
    .eq('id', params.docId)
    .eq('submission_id', params.id)
    .single()

  if (!document) {
    return NextResponse.json({ error: 'Document not found', code: 'not_found' }, { status: 404 })
  }

  await supabase.storage.from('vendor-documents').remove([document.storage_path])
  const { error } = await supabase.from('documents').delete().eq('id', params.docId)

  if (error) {
    return NextResponse.json({ error: error.message, code: 'delete_failed' }, { status: 400 })
  }

  return NextResponse.json({ success: true }, { status: 200 })
}
