import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

export type RfpListItem = Tables<'rfps'> & { vendor_count: number }

async function fetchRecentRfps(limit: number): Promise<RfpListItem[]> {
  const { data, error } = await supabase
    .from('rfps')
    .select('*, rfp_vendor_entries(count)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error

  return (data ?? []).map((rfp) => ({
    ...rfp,
    vendor_count: (rfp as { rfp_vendor_entries?: Array<{ count: number }> }).rfp_vendor_entries?.[0]?.count ?? 0,
  }))
}

export function useRecentRfps(limit = 5) {
  return useQuery({
    queryKey: ['recent-rfps', limit],
    queryFn: () => fetchRecentRfps(limit),
  })
}
