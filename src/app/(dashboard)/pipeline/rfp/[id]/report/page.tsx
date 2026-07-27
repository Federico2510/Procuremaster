'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { Loader2, Download, Link2, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { ReportContent } from '@/components/reports/report-content'
import { PageSpinner } from '@/components/ui/page-spinner'
import { useRfp } from '@/lib/queries/rfps'
import { useReport, useGenerateReport } from '@/lib/queries/evaluation'
import { useCreateApproval } from '@/lib/queries/approvals'

export default function ComparisonReportPage() {
  const params = useParams<{ id: string }>()
  const rfpId = params.id
  const { data: rfpData } = useRfp(rfpId)
  const { data, isLoading, error } = useReport(rfpId)
  const generateReport = useGenerateReport(rfpId)
  const createApproval = useCreateApproval()
  const [isExporting, setIsExporting] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [selectedVendorId, setSelectedVendorId] = useState<string>('')

  async function onGenerate() {
    if (!data) return
    try {
      await generateReport.mutateAsync(data.evaluation.id)
      toast.success('Report generated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not generate report')
    }
  }

  async function onExport() {
    setIsExporting(true)
    try {
      const res = await fetch(`/api/reports/${rfpId}/export`, { method: 'POST' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? 'Export failed')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${rfpData?.rfp.title ?? 'vendor-comparison-report'}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not export PDF')
    } finally {
      setIsExporting(false)
    }
  }

  function onCopyLink() {
    navigator.clipboard.writeText(window.location.href)
    toast.success('Link copied to clipboard')
  }

  function onOpenSubmit() {
    if (!data || data.vendors.length === 0) return
    setSelectedVendorId(data.vendors[0]!.vendorAccountId)
    setSubmitOpen(true)
  }

  async function onSubmitForApproval() {
    if (!selectedVendorId) return
    try {
      await createApproval.mutateAsync({ rfpId, vendorAccountId: selectedVendorId })
      toast.success('Submitted for approval')
      setSubmitOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit for approval')
    }
  }

  if (isLoading) {
    return <PageSpinner />
  }

  if (error || !data) {
    return (
      <div>
        <Breadcrumb
          items={[
            { label: 'Pipeline', href: '/pipeline' },
            { label: rfpData?.rfp.title ?? 'RFP', href: `/pipeline/rfp/${rfpId}` },
            { label: 'Report' },
          ]}
        />
        <div className="px-8 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {error instanceof Error
              ? error.message
              : 'No evaluation data yet. Score vendors from the RFP page first.'}
          </p>
        </div>
      </div>
    )
  }

  const hasReport = data.evaluation.status === 'report_generated'

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Pipeline', href: '/pipeline' },
          { label: rfpData?.rfp.title ?? 'RFP', href: `/pipeline/rfp/${rfpId}` },
          { label: 'Report' },
        ]}
      />

      <div className="px-8 py-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="font-heading text-3xl text-foreground">Vendor Comparison Report</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{data.rfp.title}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCopyLink}>
              <Link2 className="size-4" />
              Copy Share Link
            </Button>
            <Button variant="outline" onClick={onExport} disabled={isExporting}>
              {isExporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              Export PDF
            </Button>
            <Button variant="outline" onClick={onGenerate} disabled={generateReport.isPending}>
              {generateReport.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              {hasReport ? 'Regenerate Report' : 'Generate Report'}
            </Button>
            <Button onClick={onOpenSubmit}>
              <Send className="size-4" />
              Submit for Approval
            </Button>
          </div>
        </div>

        <ReportContent report={data} />
      </div>

      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submit for Approval</DialogTitle>
            <DialogDescription>
              Select the vendor you are recommending. This will notify your Finance Approver and lock in
              your selection.
            </DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor="vendorSelect">Recommended Vendor</Label>
            <select
              id="vendorSelect"
              className="mt-1.5 h-10 w-full rounded border border-input bg-background px-3 text-sm text-foreground"
              value={selectedVendorId}
              onChange={(e) => setSelectedVendorId(e.target.value)}
            >
              {data.vendors.map((v) => (
                <option key={v.vendorAccountId} value={v.vendorAccountId}>
                  {v.companyName} — {(Math.round(v.weightedScore * 10) / 10).toFixed(1)}/10
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>
              Cancel
            </Button>
            <Button onClick={onSubmitForApproval} disabled={createApproval.isPending}>
              {createApproval.isPending && <Loader2 className="size-4 animate-spin" />}
              Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
