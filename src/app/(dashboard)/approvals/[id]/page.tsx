'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Loader2, AlertTriangle, Check, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/ui/status-badge'
import { ReportContent } from '@/components/reports/report-content'
import { PageSpinner } from '@/components/ui/page-spinner'
import { cn } from '@/lib/utils'
import { slaColor, SLA_TEXT_CLASSES } from '@/lib/sla'
import { useApproval, useDecideApproval, useRecallApproval } from '@/lib/queries/approvals'
import { useCurrentRole } from '@/lib/queries/use-current-role'
import type { Enums } from '@/types'

const REJECTION_REASONS: { value: Enums<'rejection_reason'>; label: string }[] = [
  { value: 'budget_concerns', label: 'Budget concerns' },
  { value: 'compliance_risk', label: 'Compliance risk' },
  { value: 'insufficient_information', label: 'Insufficient information' },
  { value: 'other', label: 'Other' },
]

export default function ApprovalDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { data, isLoading } = useApproval(params.id)
  const decideApproval = useDecideApproval(params.id)
  const recallApproval = useRecallApproval(params.id)
  const role = useCurrentRole()

  const [decisionOpen, setDecisionOpen] = useState<'approved' | 'rejected' | null>(null)
  const [comment, setComment] = useState('')
  const [rejectionReason, setRejectionReason] = useState<Enums<'rejection_reason'>>('other')
  const [recallOpen, setRecallOpen] = useState(false)

  if (isLoading || !data) {
    return <PageSpinner />
  }

  const { approval, escalatedFlags, report } = data
  const isPending = approval.status === 'pending'

  async function onDecide() {
    if (!comment.trim()) {
      toast.error('A comment is required')
      return
    }
    try {
      if (decisionOpen === 'approved') {
        await decideApproval.mutateAsync({ decision: 'approved', comment })
      } else if (decisionOpen === 'rejected') {
        await decideApproval.mutateAsync({ decision: 'rejected', comment, rejectionReason })
      }
      toast.success(`Approval ${decisionOpen}`)
      setDecisionOpen(null)
      setComment('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not record decision')
    }
  }

  async function onRecall() {
    try {
      await recallApproval.mutateAsync()
      toast.success('Approval request recalled')
      setRecallOpen(false)
      router.push('/approvals')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not recall approval request')
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Approvals', href: '/approvals' }, { label: approval.rfps?.title ?? 'Request' }]} />

      <div className="px-8 py-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground">{approval.rfps?.title ?? 'Approval Request'}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Submitted by {approval.submitter?.full_name ?? 'Unknown'} on{' '}
              {new Date(approval.created_at).toLocaleDateString()} · Vendor:{' '}
              {approval.vendor_accounts?.company_name ?? '—'}
            </p>
            {isPending && (
              <p className={cn('mt-1 text-sm', SLA_TEXT_CLASSES[slaColor(approval.sla_due_at)])}>
                SLA due {new Date(approval.sla_due_at).toLocaleString()}
              </p>
            )}
          </div>
          <StatusBadge status={approval.status} />
        </div>

        {escalatedFlags.length > 0 && (
          <section className="mb-8 rounded border border-red-200 bg-red-50 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-medium text-red-800">
              <AlertTriangle className="size-4" />
              Escalated Compliance Flags
            </div>
            <div className="space-y-2">
              {escalatedFlags.map((flag) => (
                <div key={flag.id} className="rounded border border-red-100 bg-white p-3 text-sm">
                  <p className="font-medium capitalize text-foreground">{flag.flag_type.replace(/_/g, ' ')}</p>
                  <p className="mt-1 text-muted-foreground">{flag.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {report ? (
          <ReportContent report={report} />
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Report data unavailable.</p>
        )}

        <section className="mt-8 rounded border border-border bg-card p-6">
          {!isPending ? (
            <div>
              <p className="text-sm font-medium text-foreground">
                Decision: <span className="capitalize">{approval.status}</span>
              </p>
              {approval.decision_comment && (
                <p className="mt-2 text-sm text-muted-foreground">&quot;{approval.decision_comment}&quot;</p>
              )}
              {approval.rejection_reason && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Reason: {approval.rejection_reason.replace(/_/g, ' ')}
                </p>
              )}
              {approval.decided_at && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Decided {new Date(approval.decided_at).toLocaleString()}
                </p>
              )}
              {approval.recalled_at && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Recalled {new Date(approval.recalled_at).toLocaleString()}
                </p>
              )}
            </div>
          ) : role === 'finance_approver' ? (
            <div className="flex gap-3">
              <Button
                className="bg-green-600 text-white hover:bg-green-700"
                onClick={() => {
                  setDecisionOpen('approved')
                  setComment('')
                }}
              >
                <Check className="size-4" />
                Approve
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  setDecisionOpen('rejected')
                  setComment('')
                  setRejectionReason('other')
                }}
              >
                <X className="size-4" />
                Reject
              </Button>
            </div>
          ) : role === 'procurement_manager' ? (
            <div className="flex gap-3">
              <p className="flex-1 self-center text-sm text-muted-foreground">
                Awaiting decision from your Finance Approver.
              </p>
              <Button variant="outline" onClick={() => setRecallOpen(true)}>
                Recall
              </Button>
            </div>
          ) : null}
        </section>
      </div>

      <Dialog open={decisionOpen !== null} onOpenChange={(open) => !open && setDecisionOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{decisionOpen === 'approved' ? 'Approve' : 'Reject'} this vendor selection?</DialogTitle>
            <DialogDescription>
              {decisionOpen === 'approved'
                ? 'This will create a contract and mark the vendor as Contracted.'
                : 'The Procurement Manager will be notified with your reason.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {decisionOpen === 'rejected' && (
              <div>
                <Label htmlFor="rejectionReason">Reason</Label>
                <select
                  id="rejectionReason"
                  className="mt-1.5 h-10 w-full rounded border border-input bg-background px-3 text-sm text-foreground"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value as Enums<'rejection_reason'>)}
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <Label htmlFor="comment">
                Comment<span className="text-destructive">*</span>
              </Label>
              <Textarea id="comment" className="mt-1.5" value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDecisionOpen(null)}>
              Cancel
            </Button>
            <Button onClick={onDecide} disabled={decideApproval.isPending}>
              {decideApproval.isPending && <Loader2 className="size-4 animate-spin" />}
              Confirm {decisionOpen === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={recallOpen} onOpenChange={setRecallOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recall this approval request?</AlertDialogTitle>
            <AlertDialogDescription>
              The Finance Approver will no longer be able to act on it. You can resubmit later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onRecall}>Recall</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
