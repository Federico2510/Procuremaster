import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<string, string> = {
  // RFP pipeline statuses
  requirements_received: 'bg-slate-100 text-slate-700',
  rfp_created: 'bg-slate-100 text-slate-700',
  vendors_invited: 'bg-blue-100 text-blue-800',
  submissions_in: 'bg-blue-100 text-blue-800',
  under_evaluation: 'bg-blue-100 text-blue-800',
  shortlisted: 'bg-amber-100 text-amber-800',
  approval_pending: 'bg-amber-100 text-amber-800',
  contracted: 'bg-green-100 text-green-800',
  archived: 'bg-slate-100 text-slate-700',
  // Vendor pipeline statuses
  invited: 'bg-slate-100 text-slate-700',
  submitted: 'bg-blue-100 text-blue-800',
  under_review: 'bg-blue-100 text-blue-800',
  approved: 'bg-green-100 text-green-800',
  not_selected: 'bg-red-100 text-red-800',
  // Requirement statuses
  draft: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-100 text-blue-800',
  vendor_selected: 'bg-amber-100 text-amber-800',
  closed: 'bg-slate-100 text-slate-700',
  // Approval statuses
  pending: 'bg-amber-100 text-amber-800',
  rejected: 'bg-red-100 text-red-800',
  recalled: 'bg-slate-100 text-slate-700',
  // Contract statuses
  active: 'bg-green-100 text-green-800',
  expiring_soon: 'bg-amber-100 text-amber-800',
  expired: 'bg-red-100 text-red-800',
  terminated: 'bg-slate-100 text-slate-700',
  // Compliance flag statuses
  open: 'bg-slate-100 text-slate-700',
  acknowledged: 'bg-blue-100 text-blue-800',
  escalated: 'bg-red-100 text-red-800',
}

const STATUS_LABELS: Record<string, string> = {
  requirements_received: 'Requirements Received',
  rfp_created: 'RFP Created',
  vendors_invited: 'Vendors Invited',
  submissions_in: 'Submissions In',
  under_evaluation: 'Under Evaluation',
  shortlisted: 'Shortlisted',
  approval_pending: 'Approval Pending',
  contracted: 'Contracted',
  archived: 'Archived',
  invited: 'Invited',
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  not_selected: 'Not Selected',
  draft: 'Draft',
  in_progress: 'In Progress',
  vendor_selected: 'Vendor Selected',
  closed: 'Closed',
  pending: 'Pending',
  rejected: 'Rejected',
  recalled: 'Recalled',
  active: 'Active',
  expiring_soon: 'Expiring Soon',
  expired: 'Expired',
  terminated: 'Terminated',
  open: 'Open',
  acknowledged: 'Acknowledged',
  escalated: 'Escalated',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium tracking-wide',
        STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700'
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}
