'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { Plus } from 'lucide-react'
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
import { StatusBadge } from '@/components/ui/status-badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { VendorListTable } from '@/components/pipeline/vendor-list-table'
import { CreateRfpModal } from '@/components/pipeline/create-rfp-modal'
import { InviteVendorModal } from '@/components/pipeline/invite-vendor-modal'
import { EvaluationSetupModal } from '@/components/pipeline/evaluation-setup-modal'
import { PageSpinner } from '@/components/ui/page-spinner'
import { useRfp, useUpdateRfpStatus } from '@/lib/queries/rfps'
import { useEvaluation } from '@/lib/queries/evaluation'
import { useRfpActivity } from '@/lib/queries/activity'
import { useCurrentRole } from '@/lib/queries/use-current-role'
import Link from 'next/link'

const SUBMITTED_OR_LATER = ['submitted', 'under_review', 'approved', 'not_selected']

export default function RfpDetailPage() {
  const params = useParams<{ id: string }>()
  const rfpId = params.id
  const role = useCurrentRole()
  const isPm = role === 'procurement_manager'
  const { data, isLoading } = useRfp(rfpId)
  const updateStatus = useUpdateRfpStatus()
  const { data: evaluationData } = useEvaluation(rfpId)
  const { data: activityData } = useRfpActivity(rfpId)

  const [editOpen, setEditOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [evaluationOpen, setEvaluationOpen] = useState(false)

  if (isLoading || !data) {
    return <PageSpinner />
  }

  const { rfp, vendors } = data
  const hasSubmissions = vendors.some((v) => SUBMITTED_OR_LATER.includes(v.status))

  async function onArchive() {
    try {
      await updateStatus.mutateAsync({ id: rfpId, status: 'archived' })
      toast.success('RFP archived')
      setArchiveOpen(false)
    } catch {
      toast.error('Could not archive RFP')
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Pipeline', href: '/pipeline' }, { label: rfp.title }]} />

      <div className="grid grid-cols-[35%_65%]">
        <div className="border-r border-border p-8">
          <div className="mb-4 flex items-start justify-between">
            <h1 className="font-heading text-2xl text-foreground">{rfp.title}</h1>
          </div>
          <StatusBadge status={rfp.status} />

          <Tabs defaultValue="details" className="mt-6">
            <TabsList>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>
            <TabsContent value="details">
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Department</dt>
                  <dd className="text-foreground">{rfp.department}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Budget Range</dt>
                  <dd className="text-foreground">
                    {rfp.budget_min ?? '—'} – {rfp.budget_max ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Submission Deadline</dt>
                  <dd className="text-foreground">
                    {rfp.submission_deadline
                      ? new Date(rfp.submission_deadline).toLocaleDateString()
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Description</dt>
                  <dd className="text-foreground">{rfp.description}</dd>
                </div>
              </dl>
            </TabsContent>
            <TabsContent value="activity">
              {!activityData || activityData.activity.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No activity recorded yet</p>
              ) : (
                <div className="space-y-3">
                  {activityData.activity.map((entry) => (
                    <div key={entry.id} className="border-b border-border pb-2 text-sm last:border-0">
                      <p className="text-foreground">{entry.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

          <div className="mt-8 space-y-2">
            {isPm && (
              <>
                <Button variant="outline" className="w-full" onClick={() => setEditOpen(true)}>
                  Edit RFP
                </Button>
                <Button className="w-full" onClick={() => setInviteOpen(true)}>
                  <Plus className="size-4" />
                  Invite Vendors
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={!hasSubmissions}
                  title={hasSubmissions ? undefined : 'At least one vendor must submit before evaluation can start'}
                  onClick={() => setEvaluationOpen(true)}
                >
                  Start Evaluation
                </Button>
              </>
            )}
            <Button
              variant="outline"
              className="w-full"
              disabled={!evaluationData || evaluationData.evaluation.scoring_run_count === 0}
              asChild={!!evaluationData && evaluationData.evaluation.scoring_run_count > 0}
            >
              {evaluationData && evaluationData.evaluation.scoring_run_count > 0 ? (
                <Link href={`/pipeline/rfp/${rfpId}/report`}>View Report</Link>
              ) : (
                <span>View Report</span>
              )}
            </Button>
            {isPm && (
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setArchiveOpen(true)}
                disabled={rfp.status === 'archived'}
              >
                Archive RFP
              </Button>
            )}
          </div>
        </div>

        <div className="p-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-2xl text-foreground">Vendors</h2>
            {isPm && (
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <Plus className="size-4" />
                Invite Vendor
              </Button>
            )}
          </div>
          <VendorListTable rfpId={rfpId} vendors={vendors} />
        </div>
      </div>

      {isPm && (
        <>
          <CreateRfpModal open={editOpen} onOpenChange={setEditOpen} existingRfp={rfp} />
          <InviteVendorModal rfpId={rfpId} open={inviteOpen} onOpenChange={setInviteOpen} />
          <EvaluationSetupModal rfpId={rfpId} open={evaluationOpen} onOpenChange={setEvaluationOpen} />

          <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Archive this RFP?</AlertDialogTitle>
                <AlertDialogDescription>
                  The RFP will move to the Archived column. This can be reversed later from the pipeline board.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onArchive}>Archive</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  )
}
