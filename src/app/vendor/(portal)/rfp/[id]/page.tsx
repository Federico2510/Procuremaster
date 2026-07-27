'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { Upload, FileText, X, CheckCircle2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageSpinner } from '@/components/ui/page-spinner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  useVendorRfp,
  useGetOrCreateSubmission,
  useUploadDocument,
  useRemoveDocument,
  useSubmitProposal,
} from '@/lib/queries/vendor'

const MAX_FILE_SIZE = 50 * 1024 * 1024
const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function VendorRfpSubmissionPage() {
  const params = useParams<{ id: string }>()
  const rfpId = params.id
  const { data, isLoading, refetch } = useVendorRfp(rfpId)
  const getOrCreateSubmission = useGetOrCreateSubmission()

  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Guards against re-firing the get-or-create call on every re-render — the
  // mutation object's identity/pending-state changes each render, and
  // without this ref an effect depending on it (or retrying after a failed
  // attempt) would loop indefinitely, flooding the API.
  const hasAttemptedCreate = useRef(false)

  const uploadDocument = useUploadDocument(submissionId ?? '', rfpId)
  const removeDocument = useRemoveDocument(submissionId ?? '', rfpId)
  const submitProposal = useSubmitProposal(rfpId)

  useEffect(() => {
    if (data?.submission) {
      setSubmissionId(data.submission.id)
      return
    }
    if (data && !data.submission && !submissionId && !hasAttemptedCreate.current) {
      hasAttemptedCreate.current = true
      getOrCreateSubmission.mutate(rfpId, {
        onSuccess: (res) => setSubmissionId(res.submission.id),
        onError: () => {
          toast.error('Could not start your submission. Please refresh and try again.')
          hasAttemptedCreate.current = false
        },
      })
    }
    // getOrCreateSubmission is a fresh object each render — intentionally
    // excluded from deps to avoid re-triggering; hasAttemptedCreate guards
    // against duplicate calls instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, rfpId, submissionId])

  if (isLoading || !data) {
    return <PageSpinner />
  }

  const isLocked = data.submission?.status !== 'in_progress' && data.submission?.status !== undefined
  const documents = data.documents
  const deadline = data.submissionDeadline ? new Date(data.submissionDeadline) : null
  const daysToDeadline = deadline
    ? Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null

  function validateAndUpload(files: FileList | null) {
    if (!files) return
    setLocalError(null)

    // Type/size validation must run regardless of whether the lazily-created
    // submission has finished being provisioned yet — it previously bailed
    // out early on `!submissionId`, silently no-opping (no error, no upload)
    // if the user picked a file before that async setup completed.
    const validFiles: File[] = []
    for (const file of Array.from(files)) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setLocalError('Only PDF, DOCX, and XLSX files are supported.')
        continue
      }
      if (file.size > MAX_FILE_SIZE) {
        setLocalError('File exceeds the 50MB limit. Please compress or split the file.')
        continue
      }
      validFiles.push(file)
    }

    if (validFiles.length === 0) return

    if (!submissionId) {
      toast.error('Still preparing your submission — please try again in a moment.')
      return
    }

    for (const file of validFiles) {
      uploadDocument.mutate(file, {
        onSuccess: () => refetch(),
        onError: (err) => toast.error(err instanceof Error ? err.message : 'Upload failed'),
      })
    }
  }

  async function onConfirmSubmit() {
    if (!submissionId) return
    try {
      await submitProposal.mutateAsync(submissionId)
      toast.success('Proposal submitted')
      setConfirmOpen(false)
      refetch()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit proposal')
      setConfirmOpen(false)
    }
  }

  return (
    <div className="px-8 py-8">
      <div className="mb-8 rounded border border-border bg-card p-6 shadow-sm">
        <h1 className="font-heading text-2xl text-card-foreground">{data.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{data.orgName}</p>
        <p className="mt-4 text-sm text-foreground">{data.description}</p>
        <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
          <span>Deadline: {deadline ? deadline.toLocaleDateString() : '—'}</span>
          {daysToDeadline !== null && daysToDeadline <= 7 && daysToDeadline >= 0 && (
            <span className="text-destructive">
              {daysToDeadline === 0 ? 'Due today' : `${daysToDeadline} day${daysToDeadline > 1 ? 's' : ''} left`}
            </span>
          )}
        </div>
      </div>

      {data.vendorStatus === 'shortlisted' && (
        <div className="mb-6 rounded border border-amber-200 bg-amber-100 p-4 text-sm text-amber-800">
          Your proposal has been shortlisted for this RFP.
        </div>
      )}
      {data.vendorStatus === 'not_selected' && (
        <div className="mb-6 rounded border border-slate-200 bg-slate-100 p-4 text-sm text-slate-700">
          Thank you for your proposal. Another vendor has been selected for this RFP.
        </div>
      )}
      {data.vendorStatus === 'contracted' && (
        <div className="mb-6 rounded border border-green-200 bg-green-100 p-4 text-sm text-green-800">
          Congratulations — your proposal has been approved. The procurement team will be in touch.
        </div>
      )}

      {isLocked ? (
        <div className="rounded border border-border bg-card p-6 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-2 size-6 text-green-600" />
          <p className="text-sm font-medium text-foreground">Proposal submitted</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Once submitted, your proposal cannot be edited.
          </p>
        </div>
      ) : (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragActive(false)
              validateAndUpload(e.dataTransfer.files)
            }}
            className={`flex flex-col items-center justify-center rounded border-2 border-dashed p-10 text-center transition-colors ${
              dragActive ? 'border-primary bg-accent/40' : 'border-border bg-muted/30'
            }`}
          >
            <Upload className="mb-2 size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Drag and drop files here, or</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse files
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx"
              className="hidden"
              onChange={(e) => validateAndUpload(e.target.files)}
            />
            <p className="mt-2 text-xs text-muted-foreground">PDF, DOCX, XLSX — max 50MB per file</p>
          </div>

          {localError && (
            <p className="mt-2 flex items-center gap-1 text-xs text-destructive">
              <AlertCircle className="size-3" />
              {localError}
            </p>
          )}

          <div className="mt-4 space-y-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded border border-border bg-card p-3"
              >
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-foreground">{doc.file_name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(doc.file_size_bytes)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-green-600" />
                  <button
                    type="button"
                    onClick={() =>
                      removeDocument.mutate(doc.id, {
                        onSuccess: () => refetch(),
                        onError: () => toast.error('Could not remove document'),
                      })
                    }
                    className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label={`Remove ${doc.file_name}`}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Button
            className="mt-6 w-full"
            size="lg"
            disabled={documents.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            Submit Proposal
          </Button>
        </>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your proposal?</AlertDialogTitle>
            <AlertDialogDescription>
              Once submitted, you cannot edit your proposal. Proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmSubmit}>Submit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
