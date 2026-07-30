import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'

export type PmDashboardStats = {
  role: 'procurement_manager'
  activeRfps: number
  vendorsUnderEvaluation: number
  pendingApprovals: number
  contractsExpiringSoon: number
}

export type DhDashboardStats = {
  role: 'department_head'
  openRequirements: number
  awaitingReview: number
  completedThisMonth: number
}

export type FaDashboardStats = {
  role: 'finance_approver'
  pendingApprovals: number
  approvedThisMonth: number
  rejectedThisMonth: number
  avgDecisionHours: number | null
}

export type DashboardStats = PmDashboardStats | DhDashboardStats | FaDashboardStats

function startOfMonthIso() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

async function fetchDhStats(userId: string): Promise<DhDashboardStats> {
  const monthStart = startOfMonthIso()
  const [openRequirements, myRequirements, closedThisMonth] = await Promise.all([
    supabase
      .from('requirements')
      .select('id', { count: 'exact', head: true })
      .eq('raised_by', userId)
      .eq('is_deleted', false)
      .not('status', 'in', '(closed)'),
    supabase
      .from('requirements')
      .select('id, linked_rfp_id')
      .eq('raised_by', userId)
      .eq('is_deleted', false)
      .not('linked_rfp_id', 'is', null),
    supabase
      .from('requirements')
      .select('id', { count: 'exact', head: true })
      .eq('raised_by', userId)
      .eq('status', 'closed')
      .gte('updated_at', monthStart),
  ])

  const linkedRfpIds = (myRequirements.data ?? [])
    .map((r) => r.linked_rfp_id)
    .filter((id): id is string => !!id)

  let awaitingReview = 0
  if (linkedRfpIds.length > 0) {
    const { count } = await supabase
      .from('evaluations')
      .select('id', { count: 'exact', head: true })
      .in('rfp_id', linkedRfpIds)
      .eq('status', 'report_generated')
    awaitingReview = count ?? 0
  }

  return {
    role: 'department_head',
    openRequirements: openRequirements.count ?? 0,
    awaitingReview,
    completedThisMonth: closedThisMonth.count ?? 0,
  }
}

async function fetchFaStats(userId: string): Promise<FaDashboardStats> {
  const monthStart = startOfMonthIso()
  const [pending, approvedThisMonth, rejectedThisMonth, decidedThisMonth] = await Promise.all([
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'pending'),
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'approved')
      .gte('decided_at', monthStart),
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_to', userId)
      .eq('status', 'rejected')
      .gte('decided_at', monthStart),
    supabase
      .from('approval_requests')
      .select('created_at, decided_at')
      .eq('submitted_to', userId)
      .not('decided_at', 'is', null)
      .gte('decided_at', monthStart),
  ])

  const decisions = decidedThisMonth.data ?? []
  const avgDecisionHours =
    decisions.length > 0
      ? decisions.reduce((sum, d) => {
          const diffMs = new Date(d.decided_at as string).getTime() - new Date(d.created_at).getTime()
          return sum + diffMs / (1000 * 60 * 60)
        }, 0) / decisions.length
      : null

  return {
    role: 'finance_approver',
    pendingApprovals: pending.count ?? 0,
    approvedThisMonth: approvedThisMonth.count ?? 0,
    rejectedThisMonth: rejectedThisMonth.count ?? 0,
    avgDecisionHours,
  }
}

async function fetchPmStats(): Promise<PmDashboardStats> {
  const [activeRfps, vendorsUnderEvaluation, pendingApprovals, contractsExpiringSoon] = await Promise.all([
    supabase
      .from('rfps')
      .select('id', { count: 'exact', head: true })
      .eq('is_deleted', false)
      .not('status', 'in', '(contracted,archived)'),
    supabase
      .from('rfp_vendor_entries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'under_review'),
    supabase.from('approval_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('contracts')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'expiring_soon')
      .eq('is_deleted', false),
  ])

  return {
    role: 'procurement_manager',
    activeRfps: activeRfps.count ?? 0,
    vendorsUnderEvaluation: vendorsUnderEvaluation.count ?? 0,
    pendingApprovals: pendingApprovals.count ?? 0,
    contractsExpiringSoon: contractsExpiringSoon.count ?? 0,
  }
}

export function useDashboardStats() {
  const { session, appMetadata } = useAuth()
  const userId = session?.user.id

  return useQuery<DashboardStats>({
    queryKey: ['dashboard-stats', appMetadata.role, userId],
    queryFn: async () => {
      if (appMetadata.role === 'department_head') return fetchDhStats(userId as string)
      if (appMetadata.role === 'finance_approver') return fetchFaStats(userId as string)
      return fetchPmStats()
    },
    enabled: !!appMetadata.role && !!userId,
  })
}
