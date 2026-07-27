import { createAdminClient } from '@/lib/supabase/admin'
import { extractText } from '@/lib/documents/extract-text'
import { generateJson } from '@/lib/gemini/client'
import { extractionPrompt } from '@/lib/gemini/prompts'
import { createNotification } from '@/lib/notifications/create-notification'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

type ExtractionResult = {
  vendorName: string | null
  companyOverview: string | null
  pricing: string | null
  paymentTerms: string | null
  deliveryTimeline: string | null
  sla: string | null
  warranty: string | null
  terminationConditions: string | null
  dataPrivacy: string | null
  keyDifferentiators: string | null
}

async function notifyExtractionFailed(
  admin: SupabaseClient<Database>,
  documentId: string,
  fileName: string
) {
  const { data: document } = await admin
    .from('documents')
    .select('submission_id, submissions(org_id, rfp_id, vendor_accounts(company_name))')
    .eq('id', documentId)
    .single()

  if (!document?.submissions) return

  const { org_id: orgId, rfp_id: rfpId, vendor_accounts: vendor } = document.submissions

  const { data: pms } = await admin
    .from('profiles')
    .select('id')
    .eq('org_id', orgId)
    .eq('role', 'procurement_manager')

  for (const pm of pms ?? []) {
    await createNotification({
      orgId,
      recipientId: pm.id,
      type: 'extraction_failed',
      title: 'Document extraction failed',
      body: `"${fileName}" from ${vendor?.company_name ?? 'a vendor'} could not be processed.`,
      entityType: 'rfp',
      entityId: rfpId,
    })
  }
}

/**
 * Runs the full extraction pipeline for one document: download from
 * Storage, extract raw text, call Gemini, and persist results. Uses the
 * admin client since this runs as a background/system process, not on
 * behalf of any particular user's session (Backend Schema 8.4 lists this
 * route's role as "System").
 */
export async function processDocument(documentId: string): Promise<void> {
  const admin = createAdminClient()

  const { data: document } = await admin
    .from('documents')
    .select('id, file_name, storage_path, file_type, extraction_attempts')
    .eq('id', documentId)
    .single()

  if (!document) return

  await admin
    .from('documents')
    .update({ extraction_status: 'processing', extraction_attempts: document.extraction_attempts + 1 })
    .eq('id', documentId)

  try {
    const { data: fileData, error: downloadError } = await admin.storage
      .from('vendor-documents')
      .download(document.storage_path)

    if (downloadError || !fileData) {
      throw new Error(downloadError?.message ?? 'Could not download file from storage')
    }

    const buffer = Buffer.from(await fileData.arrayBuffer())
    const text = await extractText(buffer, document.file_type)

    if (!text || text.length < 20) {
      await admin
        .from('documents')
        .update({
          extraction_status: 'failed',
          extraction_error:
            'This document appears to be a scanned image. Text extraction is not supported for scanned files in this version.',
        })
        .eq('id', documentId)
      await notifyExtractionFailed(admin, documentId, document.file_name)
      return
    }

    const extracted = await generateJson<ExtractionResult>(extractionPrompt(text))

    await admin
      .from('documents')
      .update({
        extraction_status: 'extracted',
        extraction_error: null,
        last_extracted_at: new Date().toISOString(),
        raw_extraction: extracted,
        extracted_vendor_name: extracted.vendorName,
        extracted_pricing: extracted.pricing,
        extracted_payment_terms: extracted.paymentTerms,
        extracted_delivery: extracted.deliveryTimeline,
        extracted_sla: extracted.sla,
        extracted_warranty: extracted.warranty,
        extracted_termination: extracted.terminationConditions,
        extracted_data_privacy: extracted.dataPrivacy,
      })
      .eq('id', documentId)
  } catch (err) {
    await admin
      .from('documents')
      .update({
        extraction_status: 'failed',
        extraction_error: err instanceof Error ? err.message : 'Extraction failed',
      })
      .eq('id', documentId)
    await notifyExtractionFailed(admin, documentId, document.file_name)
  }
}
