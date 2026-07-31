import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

export type ApprovalListItem = Tables<'approval_requests'> & {
  rfps: { title: string } | null
  submitter: { full_name: string } | null
}

async function fetchPendingApprovals(userId: string, limit: number): Promise<ApprovalListItem[]> {
  const { data, error } = await supabase
    .from('approval_requests')
    .select('*, rfps(title), submitter:profiles!submitted_by(full_name)')
    .eq('submitted_to', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as unknown as ApprovalListItem[]
}

export function usePendingApprovals(limit = 8) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['pending-approvals', userId, limit],
    queryFn: () => fetchPendingApprovals(userId as string, limit),
    enabled: !!userId,
  })
}
