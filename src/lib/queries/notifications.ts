import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'

type Notification = Tables<'notifications'>

async function fetchNotifications(): Promise<Notification[]> {
  const res = await fetch('/api/notifications')
  if (!res.ok) throw new Error('Failed to fetch notifications')
  const body = await res.json()
  return body.notifications
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    refetchInterval: 30000,
  })
}

export function notificationHref(n: Notification): string | null {
  if (!n.entity_id) return null
  switch (n.type) {
    case 'vendor_submitted':
    case 'scoring_complete':
    case 'extraction_failed':
      return `/pipeline/rfp/${n.entity_id}`
    case 'evaluation_ready':
      return `/pipeline/rfp/${n.entity_id}/report`
    case 'approval_requested':
    case 'approval_sla_warning':
    case 'approval_decided':
      return `/approvals/${n.entity_id}`
    case 'renewal_alert':
      return `/contracts/${n.entity_id}`
    case 'requirement_submitted':
      return `/requirements/${n.entity_id}`
    default:
      return null
  }
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/notifications/read-all', { method: 'PATCH' })
      if (!res.ok) throw new Error('Failed to mark notifications read')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
