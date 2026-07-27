import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { processDocument } from '@/lib/gemini/process-document'

const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB
const ACCEPTED_TYPES: Record<string, 'pdf' | 'docx' | 'xlsx'> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('id, org_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!vendorAccount) {
    return NextResponse.json({ error: 'Vendor account not found', code: 'not_found' }, { status: 404 })
  }

  const { data: submission } = await supabase
    .from('submissions')
    .select('id, rfp_id, status, vendor_account_id')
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

  const formData = await request.formData()
  const file = formData.get('file')

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided', code: 'validation_error' }, { status: 400 })
  }

  const fileType = ACCEPTED_TYPES[file.type]
  if (!fileType) {
    return NextResponse.json(
      { error: 'Only PDF, DOCX, and XLSX files are supported', code: 'invalid_file_type' },
      { status: 400 }
    )
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'File exceeds the 50MB limit. Please compress or split the file.', code: 'file_too_large' },
      { status: 400 }
    )
  }

  const storagePath = `${vendorAccount.org_id}/${submission.rfp_id}/${vendorAccount.id}/${Date.now()}-${file.name}`

  const { error: uploadError } = await supabase.storage
    .from('vendor-documents')
    .upload(storagePath, file, { contentType: file.type })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message, code: 'upload_failed' }, { status: 400 })
  }

  const { data: document, error: docError } = await supabase
    .from('documents')
    .insert({
      org_id: vendorAccount.org_id,
      submission_id: submission.id,
      file_name: file.name,
      file_type: fileType,
      file_size_bytes: file.size,
      storage_path: storagePath,
      extraction_status: 'queued',
    })
    .select()
    .single()

  if (docError) {
    return NextResponse.json({ error: docError.message, code: 'create_failed' }, { status: 400 })
  }

  // Fire-and-forget: don't block the upload response on extraction, which
  // can take significant time. A dropped promise is fine in long-lived Node
  // dev/server processes; on Vercel serverless this should be wrapped in
  // waitUntil() (@vercel/functions) so the function isn't frozen mid-flight
  // — noted here for Phase 12 deployment.
  void processDocument(document.id)

  return NextResponse.json({ document }, { status: 201 })
}
