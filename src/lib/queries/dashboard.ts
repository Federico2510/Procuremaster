import { useQuery } from '@tanstack/react-query'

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

export function useDashboardStats<T extends DashboardStats = DashboardStats>() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async (): Promise<T> => {
      const res = await fetch('/api/dashboard/stats')
      if (!res.ok) throw new Error('Failed to fetch dashboard stats')
      return res.json()
    },
  })
}
