import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { extractText } from '@/lib/documents/extract-text'
import { generateJson } from '@/lib/gemini/client'
import { compliancePrompt } from '@/lib/gemini/prompts'
import type { Database } from '@/types/database'

type FlagType = Database['public']['Enums']['flag_type']
type FlagSeverity = Database['public']['Enums']['flag_severity']

const VALID_FLAG_TYPES: FlagType[] = [
  'payment_terms',
  'penalty_clause',
  'fee_structure',
  'price_escalation',
  'auto_renewal',
  'liability_limitation',
  'unilateral_modification',
  'jurisdiction',
  'ip_ownership',
  'data_breach_notification',
]
const VALID_SEVERITIES: FlagSeverity[] = ['high', 'medium', 'low']

type ComplianceResult = {
  flags: { flagType: string; severity: string; clauseText: string | null; explanation: string }[]
}

export async function POST(_request: Request, { params }: { params: { submissionId: string } }) {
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

  const { data: submission, error: submissionError } = await supabase
    .from('submissions')
    .select('id, org_id')
    .eq('id', params.submissionId)
    .single()

  if (submissionError || !submission) {
    return NextResponse.json({ error: 'Submission not found', code: 'not_found' }, { status: 404 })
  }

  const { data: documents, error: documentsError } = await supabase
    .from('documents')
    .select('id, storage_path, file_type')
    .eq('submission_id', submission.id)
    .eq('extraction_status', 'extracted')

  if (documentsError) {
    return NextResponse.json({ error: documentsError.message, code: 'fetch_failed' }, { status: 400 })
  }

  if (!documents || documents.length === 0) {
    return NextResponse.json(
      { error: 'No successfully extracted documents to check for compliance', code: 'no_extracted_documents' },
      { status: 400 }
    )
  }

  const documentIds = documents.map((d) => d.id)
  await supabase.from('compliance_flags').delete().in('document_id', documentIds)

  const errors: string[] = []
  const rows: {
    org_id: string
    document_id: string
    flag_type: FlagType
    severity: FlagSeverity
    clause_text: string | null
    explanation: string
  }[] = []

  for (const document of documents) {
    try {
      const { data: fileData, error: downloadError } = await supabase.storage
        .from('vendor-documents')
        .download(document.storage_path)

      if (downloadError || !fileData) {
        throw new Error(downloadError?.message ?? 'Could not download file from storage')
      }

      const buffer = Buffer.from(await fileData.arrayBuffer())
      const text = await extractText(buffer, document.file_type)
      if (!text || text.length < 20) continue

      const result = await generateJson<ComplianceResult>(compliancePrompt(text))
      for (const flag of result.flags) {
        if (
          !VALID_FLAG_TYPES.includes(flag.flagType as FlagType) ||
          !VALID_SEVERITIES.includes(flag.severity as FlagSeverity)
        ) {
          continue
        }
        rows.push({
          org_id: submission.org_id,
          document_id: document.id,
          flag_type: flag.flagType as FlagType,
          severity: flag.severity as FlagSeverity,
          clause_text: flag.clauseText,
          explanation: flag.explanation,
        })
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Compliance check failed')
    }
  }

  if (rows.length > 0) {
    const { error: insertError } = await supabase.from('compliance_flags').insert(rows)
    if (insertError) {
      return NextResponse.json({ error: insertError.message, code: 'insert_failed' }, { status: 400 })
    }
  }

  return NextResponse.json({ flagsCreated: rows.length, errors }, { status: 200 })
}
