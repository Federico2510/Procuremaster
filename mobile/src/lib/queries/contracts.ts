import { useQuery } from '@tanstack/react-query'
import { supabase } from '../supabase/client'
import type { Tables } from '../../../../src/types'

export type ContractListItem = Tables<'contracts'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
}

async function fetchExpiringContracts(): Promise<ContractListItem[]> {
  const { data, error } = await supabase
    .from('contracts')
    .select('*, rfps(title), vendor_accounts(company_name)')
    .eq('is_deleted', false)
    .eq('status', 'expiring_soon')
    .order('end_date', { ascending: true })

  if (error) throw error
  return (data ?? []) as ContractListItem[]
}

export function useExpiringContracts() {
  return useQuery({
    queryKey: ['expiring-contracts'],
    queryFn: fetchExpiringContracts,
  })
}
