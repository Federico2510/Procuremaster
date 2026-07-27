import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { Tables } from '@/types'

type Activity = Tables<'activity_log'>

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useActivityFeed(filters?: { entityType?: string; from?: string; to?: string }) {
  return useInfiniteQuery({
    queryKey: ['activity', filters ?? {}],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams()
      params.set('page', String(pageParam))
      if (filters?.entityType) params.set('entityType', filters.entityType)
      if (filters?.from) params.set('from', filters.from)
      if (filters?.to) params.set('to', filters.to)
      return fetchJson<{ activity: Activity[]; hasMore: boolean }>(`/api/activity?${params.toString()}`)
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => (lastPage.hasMore ? allPages.length : undefined),
  })
}

export function useRfpActivity(rfpId: string) {
  return useQuery({
    queryKey: ['activity', 'rfp', rfpId],
    queryFn: () => fetchJson<{ activity: Activity[] }>(`/api/activity/rfp/${rfpId}`),
    enabled: !!rfpId,
  })
}
