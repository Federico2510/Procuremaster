import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

type Notification = Tables<'notifications'>

async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', userId)
    .eq('is_read', false)
    .order('created_at', { ascending: false })
    .limit(10)

  if (error) throw error
  return data ?? []
}

export function useNotifications() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => fetchNotifications(userId as string),
    enabled: !!userId,
    refetchInterval: 30_000,
  })
}

export function notificationTabHref(
  n: Notification
): '/pipeline' | '/approvals' | '/more/contracts' | '/more/requirements' | null {
  switch (n.type) {
    case 'vendor_submitted':
    case 'scoring_complete':
    case 'extraction_failed':
    case 'evaluation_ready':
      return '/pipeline'
    case 'approval_requested':
    case 'approval_sla_warning':
    case 'approval_decided':
      return '/approvals'
    case 'renewal_alert':
      return '/more/contracts'
    case 'requirement_submitted':
      return '/more/requirements'
    default:
      return null
  }
}
