import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

async function fetchRecentActivity(limit: number): Promise<Tables<'activity_log'>[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data ?? []
}

export function useRecentActivity(limit = 5) {
  return useQuery({
    queryKey: ['recent-activity', limit],
    queryFn: () => fetchRecentActivity(limit),
  })
}
