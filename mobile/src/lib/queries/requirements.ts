import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import { useAuth } from '../auth/auth-provider'
import type { Tables } from '../../../../src/types'

export type RequirementListItem = Tables<'requirements'> & {
  profiles: { full_name: string } | null
}

async function fetchMyRequirements(userId: string, limit: number): Promise<RequirementListItem[]> {
  const { data, error } = await supabase
    .from('requirements')
    .select('*, profiles(full_name)')
    .eq('is_deleted', false)
    .eq('raised_by', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as RequirementListItem[]
}

export function useMyRequirements(limit = 5) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['my-requirements', userId, limit],
    queryFn: () => fetchMyRequirements(userId as string, limit),
    enabled: !!userId,
  })
}
