'use client'

import { useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2, Download, Upload, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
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
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/ui/status-badge'
import { PageSpinner } from '@/components/ui/page-spinner'
import { createClient } from '@/lib/supabase/client'
import { useContract, useUpdateContract, useTerminateContract, useInitiateRenewal } from '@/lib/queries/contracts'
import { useCurrentRole } from '@/lib/queries/use-current-role'

export default function ContractDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const role = useCurrentRole()
  const isPm = role === 'procurement_manager'
  const { data, isLoading } = useContract(params.id)
  const updateContract = useUpdateContract(params.id)
  const terminateContract = useTerminateContract(params.id)
  const initiateRenewal = useInitiateRenewal(params.id)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [editingAlertDays, setEditingAlertDays] = useState(false)
  const [alertDaysInput, setAlertDaysInput] = useState('')
  const [terminateOpen, setTerminateOpen] = useState(false)
  const [terminationReason, setTerminationReason] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  if (isLoading || !data) {
    return <PageSpinner />
  }

  const { contract, activity } = data

  async function onSaveAlertDays() {
    const days = Number(alertDaysInput)
    if (Number.isNaN(days) || days < 0 || days > 365) {
      toast.error('Alert threshold must be between 0 and 365 days')
      return
    }
    try {
      await updateContract.mutateAsync({ alertDays: days })
      toast.success('Alert threshold updated')
      setEditingAlertDays(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update alert threshold')
    }
  }

  async function onUploadDocument(file: File) {
    setIsUploading(true)
    try {
      const supabase = createClient()
      const path = `${contract.org_id}/${contract.id}/${Date.now()}-${file.name}`
      const { error: uploadError } = await supabase.storage.from('contract-documents').upload(path, file)
      if (uploadError) throw new Error(uploadError.message)

      await updateContract.mutateAsync({ documentPath: path })
      toast.success('Document uploaded')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setIsUploading(false)
    }
  }

  async function onDownloadDocument() {
    if (!contract.document_path) return
    const supabase = createClient()
    const { data: signed, error } = await supabase.storage
      .from('contract-documents')
      .createSignedUrl(contract.document_path, 60)
    if (error || !signed) {
      toast.error('Could not generate download link')
      return
    }
    window.open(signed.signedUrl, '_blank')
  }

  async function onTerminate() {
    if (!terminationReason.trim()) {
      toast.error('A termination reason is required')
      return
    }
    try {
      await terminateContract.mutateAsync({ reason: terminationReason })
      toast.success('Contract terminated')
      setTerminateOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not terminate contract')
    }
  }

  async function onInitiateRenewal() {
    try {
      const result = await initiateRenewal.mutateAsync()
      toast.success('Renewal RFP created')
      router.push(`/pipeline/rfp/${result.rfp.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not initiate renewal')
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Contracts', href: '/contracts' }, { label: contract.title }]} />

      <div className="px-8 py-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground">{contract.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {contract.vendor_accounts?.company_name ?? 'Unknown vendor'}
              {contract.rfps && (
                <>
                  {' · '}
                  <Link href={`/pipeline/rfp/${contract.rfp_id}`} className="text-primary hover:underline">
                    {contract.rfps.title}
                  </Link>
                </>
              )}
            </p>
          </div>
          <StatusBadge status={contract.status} />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-6 rounded border border-border bg-card p-6">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Contract Value</p>
                <p className="mt-1 text-foreground">
                  {contract.value !== null ? `${contract.currency} ${contract.value.toLocaleString()}` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Payment Terms</p>
                <p className="mt-1 text-foreground">{contract.payment_terms ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Start Date</p>
                <p className="mt-1 text-foreground">{new Date(contract.start_date).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">End Date</p>
                <p className="mt-1 text-foreground">{new Date(contract.end_date).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Renewal Alert Threshold</p>
                {editingAlertDays ? (
                  <div className="mt-1 flex items-center gap-2">
                    <Input
                      type="number"
                      className="h-8 w-20"
                      value={alertDaysInput}
                      onChange={(e) => setAlertDaysInput(e.target.value)}
                    />
                    <span className="text-xs text-muted-foreground">days</span>
                    <Button size="sm" onClick={onSaveAlertDays} disabled={updateContract.isPending}>
                      Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingAlertDays(false)}>
                      Cancel
                    </Button>
                  </div>
                ) : isPm ? (
                  <button
                    type="button"
                    className="mt-1 text-foreground underline decoration-dotted hover:text-primary"
                    onClick={() => {
                      setAlertDaysInput(String(contract.alert_days))
                      setEditingAlertDays(true)
                    }}
                  >
                    {contract.alert_days} days
                  </button>
                ) : (
                  <p className="mt-1 text-foreground">{contract.alert_days} days</p>
                )}
              </div>
            </div>

            {isPm && contract.status !== 'terminated' && (
              <div className="flex gap-2 border-t border-border pt-4">
                <Button variant="outline" onClick={onInitiateRenewal} disabled={initiateRenewal.isPending}>
                  {initiateRenewal.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )}
                  Initiate Renewal
                </Button>
                <Button variant="destructive" onClick={() => setTerminateOpen(true)}>
                  Terminate
                </Button>
              </div>
            )}

            {contract.status === 'terminated' && contract.termination_reason && (
              <div className="rounded border border-border bg-muted/40 p-3 text-sm">
                <p className="font-medium text-foreground">Termination reason</p>
                <p className="mt-1 text-muted-foreground">{contract.termination_reason}</p>
                {contract.terminated_at && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(contract.terminated_at).toLocaleString()}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded border border-border bg-card p-6">
              <h2 className="mb-3 font-heading text-lg text-foreground">Contract Document</h2>
              {contract.document_path ? (
                <Button variant="outline" onClick={onDownloadDocument}>
                  <Download className="size-4" />
                  Download
                </Button>
              ) : isPm ? (
                <>
                  <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                    {isUploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                    Upload Document
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onUploadDocument(e.target.files[0])}
                  />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No document uploaded yet</p>
              )}
            </div>

            <div className="rounded border border-border bg-card p-6">
              <h2 className="mb-3 font-heading text-lg text-foreground">Activity Log</h2>
              {activity.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No activity recorded yet</p>
              ) : (
                <div className="space-y-3">
                  {activity.map((entry) => (
                    <div key={entry.id} className="border-b border-border pb-2 text-sm last:border-0">
                      <p className="text-foreground">{entry.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <AlertDialog open={terminateOpen} onOpenChange={setTerminateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terminate this contract?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. Please provide a reason.</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={terminationReason}
            onChange={(e) => setTerminationReason(e.target.value)}
            placeholder="Reason for termination"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onTerminate}>Terminate</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
