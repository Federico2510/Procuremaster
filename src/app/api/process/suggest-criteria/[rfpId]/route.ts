import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { generateJson } from '@/lib/gemini/client'
import { criteriaSuggestionPrompt } from '@/lib/gemini/prompts'

type CriteriaSuggestion = {
  criteria: { name: string; description: string; weight: number }[]
}

export async function POST(_request: Request, { params }: { params: { rfpId: string } }) {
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

  const { data: rfp, error: rfpError } = await supabase
    .from('rfps')
    .select('title, description')
    .eq('id', params.rfpId)
    .single()

  if (rfpError || !rfp) {
    return NextResponse.json({ error: 'RFP not found', code: 'not_found' }, { status: 404 })
  }

  const { data: submissions, error: submissionsError } = await supabase
    .from('submissions')
    .select('id')
    .eq('rfp_id', params.rfpId)

  if (submissionsError) {
    return NextResponse.json({ error: submissionsError.message, code: 'fetch_failed' }, { status: 400 })
  }

  const submissionIds = (submissions ?? []).map((s) => s.id)

  const { data: documents, error: documentsError } =
    submissionIds.length > 0
      ? await supabase
          .from('documents')
          .select('raw_extraction')
          .in('submission_id', submissionIds)
          .eq('extraction_status', 'extracted')
      : { data: [], error: null }

  if (documentsError) {
    return NextResponse.json({ error: documentsError.message, code: 'fetch_failed' }, { status: 400 })
  }

  if (!documents || documents.length === 0) {
    return NextResponse.json(
      {
        error: 'At least one vendor document must be successfully extracted before criteria can be suggested',
        code: 'no_extracted_documents',
      },
      { status: 400 }
    )
  }

  const documentTexts = documents.map((d) => JSON.stringify(d.raw_extraction))

  try {
    const suggestion = await generateJson<CriteriaSuggestion>(
      criteriaSuggestionPrompt(rfp.title, rfp.description ?? '', documentTexts)
    )
    return NextResponse.json({ criteria: suggestion.criteria }, { status: 200 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Criteria suggestion failed', code: 'ai_error' },
      { status: 502 }
    )
  }
}
