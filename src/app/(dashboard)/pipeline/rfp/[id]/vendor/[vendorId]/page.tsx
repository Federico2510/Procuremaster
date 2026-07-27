'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { formatDistanceToNow } from 'date-fns'
import {
  Loader2,
  FileText,
  Download,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/ui/status-badge'
import { PageSpinner } from '@/components/ui/page-spinner'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { useRfp } from '@/lib/queries/rfps'
import { useCurrentRole } from '@/lib/queries/use-current-role'
import {
  useVendorDetail,
  useRetryDocument,
  useAcknowledgeFlag,
  useOverrideScore,
  useVendorNotes,
  useAddVendorNote,
} from '@/lib/queries/vendor-detail'

const EXTRACTION_STATUS_STYLES: Record<string, string> = {
  queued: 'bg-slate-100 text-slate-700',
  processing: 'bg-blue-100 text-blue-800',
  extracted: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
}

const SEVERITY_STYLES: Record<string, string> = {
  high: 'bg-red-100 text-red-800',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-slate-100 text-slate-600',
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function VendorDetailPage() {
  const params = useParams<{ id: string; vendorId: string }>()
  const rfpId = params.id
  const vendorId = params.vendorId
  const role = useCurrentRole()
  const isPm = role === 'procurement_manager'
  const { data: rfpData, isLoading: rfpLoading } = useRfp(rfpId)

  // Poll while any document is still processing (App Flow: "auto-refreshes
  // every 5 seconds while status is Processing").
  const { data, isLoading } = useVendorDetail(rfpId, vendorId, { poll: true })

  if (rfpLoading || isLoading || !rfpData || !data) {
    return <PageSpinner />
  }

  const vendorEntry = rfpData.vendors.find((v) => v.vendor_accounts.id === vendorId)
  const vendorName = vendorEntry?.vendor_accounts.company_name ?? 'Vendor'

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Pipeline', href: '/pipeline' },
          { label: rfpData.rfp.title, href: `/pipeline/rfp/${rfpId}` },
          { label: vendorName },
        ]}
      />

      <div className="px-8 py-8">
        <h1 className="mb-6 font-heading text-3xl text-foreground">{vendorName}</h1>

        <Tabs defaultValue="documents">
          <TabsList>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="scores">Scores</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          <TabsContent value="documents">
            <DocumentsTab rfpId={rfpId} vendorId={vendorId} documents={data.documents} isPm={isPm} />
          </TabsContent>
          <TabsContent value="scores">
            <ScoresTab
              rfpId={rfpId}
              vendorId={vendorId}
              evaluationStatus={data.evaluationStatus}
              scores={data.scores}
              isPm={isPm}
            />
          </TabsContent>
          <TabsContent value="compliance">
            <ComplianceTab rfpId={rfpId} vendorId={vendorId} flags={data.complianceFlags} isPm={isPm} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab rfpId={rfpId} vendorId={vendorId} isPm={isPm} />
          </TabsContent>
        </Tabs>

        <div className="mt-8 rounded border border-border bg-card p-4">
          <h2 className="mb-3 font-heading text-lg text-foreground">Activity</h2>
          {data.activity.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No activity recorded yet</p>
          ) : (
            <div className="space-y-2">
              {data.activity.map((entry) => (
                <div key={entry.id} className="border-b border-border pb-2 text-sm last:border-0">
                  <p className="text-foreground">{entry.description}</p>
                  <p className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DocumentsTab({
  rfpId,
  vendorId,
  documents,
  isPm,
}: {
  rfpId: string
  vendorId: string
  documents: import('@/types').Tables<'documents'>[]
  isPm: boolean
}) {
  const retryDocument = useRetryDocument(rfpId, vendorId)
  const [expanded, setExpanded] = useState<string | null>(null)

  async function onDownload(doc: import('@/types').Tables<'documents'>) {
    const supabase = createClient()
    const { data, error } = await supabase.storage
      .from('vendor-documents')
      .createSignedUrl(doc.storage_path, 60)
    if (error || !data) {
      toast.error('Could not generate download link')
      return
    }
    window.open(data.signedUrl, '_blank')
  }

  if (documents.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">No documents uploaded yet</p>
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div key={doc.id} className="rounded border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-muted-foreground" />
              <div>
                <p className="text-sm text-foreground">{doc.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {doc.file_type.toUpperCase()} · {formatBytes(doc.file_size_bytes)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium',
                  EXTRACTION_STATUS_STYLES[doc.extraction_status]
                )}
              >
                {doc.extraction_status === 'processing' && (
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                )}
                {doc.extraction_status}
              </span>
              <button
                type="button"
                onClick={() => onDownload(doc)}
                className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                title="Download"
                aria-label={`Download ${doc.file_name}`}
              >
                <Download className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {doc.extraction_status === 'failed' && (
            <div className="mt-2 flex items-center justify-between rounded bg-red-50 px-3 py-2">
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertCircle className="size-3.5" />
                {doc.extraction_error ?? 'Extraction failed.'}
              </p>
              {isPm && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  disabled={retryDocument.isPending}
                  onClick={() =>
                    retryDocument.mutate(doc.id, {
                      onError: () => toast.error('Retry failed'),
                    })
                  }
                >
                  {retryDocument.isPending && <Loader2 className="size-3 animate-spin" />}
                  Retry
                </Button>
              )}
            </div>
          )}

          {doc.extraction_status === 'extracted' && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setExpanded(expanded === doc.id ? null : doc.id)}
                className="flex items-center gap-1.5 text-xs font-medium text-violet-600"
              >
                <Sparkles className="size-3.5" />
                AI Extracted
                <ChevronDown
                  className={cn('size-3 transition-transform', expanded === doc.id && 'rotate-180')}
                />
              </button>
              {expanded === doc.id && (
                <div className="mt-2 grid grid-cols-2 gap-3 rounded bg-muted/50 p-3 text-xs">
                  <Field label="Vendor Name" value={doc.extracted_vendor_name} />
                  <Field label="Pricing" value={doc.extracted_pricing} />
                  <Field label="Payment Terms" value={doc.extracted_payment_terms} />
                  <Field label="Delivery" value={doc.extracted_delivery} />
                  <Field label="SLA" value={doc.extracted_sla} />
                  <Field label="Warranty" value={doc.extracted_warranty} />
                  <Field label="Termination" value={doc.extracted_termination} />
                  <Field label="Data Privacy" value={doc.extracted_data_privacy} />
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-foreground">{value ?? '—'}</p>
    </div>
  )
}

function ScoresTab({
  rfpId,
  vendorId,
  evaluationStatus,
  scores,
  isPm,
}: {
  rfpId: string
  vendorId: string
  evaluationStatus: string
  scores: import('@/lib/queries/vendor-detail').VendorScoreWithCriterion[]
  isPm: boolean
}) {
  const overrideScore = useOverrideScore(rfpId, vendorId)
  const [editing, setEditing] = useState<string | null>(null)
  const [scoreInput, setScoreInput] = useState('')
  const [justification, setJustification] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (evaluationStatus === 'not_started' || evaluationStatus === 'criteria_pending' || scores.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Scoring has not started for this RFP. Start evaluation from the RFP page.
      </p>
    )
  }

  const totalWeighted = scores.reduce((sum, s) => {
    const effective = s.effective_score ?? 0
    return sum + (effective * s.evaluation_criteria.weight) / 100
  }, 0)

  async function onSaveOverride(scoreId: string) {
    setError(null)
    const numeric = Number(scoreInput)
    if (Number.isNaN(numeric) || numeric < 0 || numeric > 10) {
      setError('Score must be between 0 and 10.')
      return
    }
    if (!justification.trim()) {
      setError('A justification note is required.')
      return
    }
    try {
      await overrideScore.mutateAsync({ scoreId, overrideScore: numeric, overrideJustification: justification })
      toast.success('Score updated')
      setEditing(null)
    } catch {
      toast.error('Could not save override')
    }
  }

  return (
    <div>
      <div className="space-y-3">
        {scores.map((s) => (
          <div key={s.id} className="rounded border border-border bg-card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">{s.evaluation_criteria.name}</p>
                <p className="text-xs text-muted-foreground">Weight: {s.evaluation_criteria.weight}%</p>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Sparkles className="size-3.5 text-violet-500" />
                {s.effective_score ?? s.ai_score}/10
                {s.override_score !== null && (
                  <span className="text-xs font-normal text-muted-foreground">(overridden)</span>
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{s.ai_reasoning}</p>

            {editing === s.id ? (
              <div className="mt-3 space-y-2 rounded bg-muted/50 p-3">
                <Input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  placeholder="Score (0-10)"
                />
                <Textarea
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Justification for override"
                />
                {error && (
                  <p className="flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {error}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => onSaveOverride(s.id)} disabled={overrideScore.isPending}>
                    Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              isPm && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2 text-xs"
                  onClick={() => {
                    setEditing(s.id)
                    setScoreInput(String(s.effective_score ?? s.ai_score ?? ''))
                    setJustification(s.override_justification ?? '')
                    setError(null)
                  }}
                >
                  Override
                </Button>
              )
            )}
          </div>
        ))}
      </div>

      <div
        className={cn(
          'mt-4 rounded border p-4 text-center font-heading text-2xl',
          totalWeighted >= 7
            ? 'border-green-200 bg-green-50 text-green-800'
            : totalWeighted >= 4
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-red-200 bg-red-50 text-destructive'
        )}
      >
        {totalWeighted.toFixed(1)} / 10
      </div>
    </div>
  )
}

function ComplianceTab({
  rfpId,
  vendorId,
  flags,
  isPm,
}: {
  rfpId: string
  vendorId: string
  flags: import('@/types').Tables<'compliance_flags'>[]
  isPm: boolean
}) {
  const acknowledgeFlag = useAcknowledgeFlag(rfpId, vendorId)
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')

  const counts = {
    high: flags.filter((f) => f.severity === 'high').length,
    medium: flags.filter((f) => f.severity === 'medium').length,
    low: flags.filter((f) => f.severity === 'low').length,
  }

  const filtered = severityFilter === 'all' ? flags : flags.filter((f) => f.severity === severityFilter)

  return (
    <div>
      <div className="mb-4 flex gap-4">
        <div className="flex items-center gap-1.5 text-sm">
          <AlertTriangle className="size-4 text-red-600" /> {counts.high} High
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          <AlertTriangle className="size-4 text-amber-600" /> {counts.medium} Medium
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          <AlertTriangle className="size-4 text-slate-500" /> {counts.low} Low
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        {(['all', 'high', 'medium', 'low'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSeverityFilter(s)}
            className={cn(
              'rounded-sm px-2.5 py-1 text-xs font-medium capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              severityFilter === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No flags</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((flag) => (
            <div key={flag.id} className="rounded border border-border bg-card p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-violet-500" />
                  <span
                    className={cn(
                      'rounded-sm px-2 py-0.5 text-xs font-medium capitalize',
                      SEVERITY_STYLES[flag.severity]
                    )}
                  >
                    {flag.severity} risk
                  </span>
                  <span className="text-sm font-medium capitalize text-foreground">
                    {flag.flag_type.replace(/_/g, ' ')}
                  </span>
                </div>
                <StatusBadge status={flag.status} />
              </div>
              {flag.clause_text && (
                <p className="mt-2 text-xs italic text-muted-foreground">&quot;{flag.clause_text}&quot;</p>
              )}
              <p className="mt-1 text-sm text-foreground">{flag.explanation}</p>
              {isPm && flag.status === 'open' && (
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => acknowledgeFlag.mutate({ flagId: flag.id, status: 'acknowledged' })}
                  >
                    Acknowledge
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => acknowledgeFlag.mutate({ flagId: flag.id, status: 'escalated' })}
                  >
                    Escalate
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function NotesTab({ rfpId, vendorId, isPm }: { rfpId: string; vendorId: string; isPm: boolean }) {
  const { data, isLoading } = useVendorNotes(rfpId, vendorId)
  const addNote = useAddVendorNote(rfpId, vendorId)
  const [noteText, setNoteText] = useState('')

  async function onAdd() {
    if (!noteText.trim()) return
    try {
      await addNote.mutateAsync(noteText)
      setNoteText('')
    } catch {
      toast.error('Could not add note')
    }
  }

  return (
    <div>
      {isPm && (
        <div className="mb-4 flex gap-2">
          <Textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add an internal note (never visible to the vendor)…"
            className="flex-1"
          />
          <Button onClick={onAdd} disabled={addNote.isPending || !noteText.trim()}>
            {addNote.isPending && <Loader2 className="size-4 animate-spin" />}
            Add Note
          </Button>
        </div>
      )}

      {isLoading ? (
        <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
      ) : !data || data.notes.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No notes yet</p>
      ) : (
        <div className="space-y-3">
          {data.notes.map((note) => (
            <div key={note.id} className="rounded border border-border bg-card p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{note.profiles.full_name}</span>
                <span>{formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}</span>
              </div>
              <p className="mt-1 text-sm text-foreground">{note.note_text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
