import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { processDocument } from '@/lib/gemini/process-document'

// Used two ways: (1) fired-and-forgotten internally right after a vendor
// uploads a document, and (2) called from the PM's UI via the Retry button
// on a failed document — so only PMs may call this directly over HTTP.
export async function POST(request: Request, { params }: { params: { id: string } }) {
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

  await processDocument(params.id)

  return NextResponse.json({ success: true }, { status: 200 })
}
