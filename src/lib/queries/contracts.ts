import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'
import type { UpdateContractFormValues, TerminateContractFormValues } from '@/lib/schemas/contract'

export type ContractListItem = Tables<'contracts'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
}

export type ContractDetail = Tables<'contracts'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useContracts(filters?: { status?: string; sort?: string }) {
  const params = new URLSearchParams()
  if (filters?.status) params.set('status', filters.status)
  if (filters?.sort) params.set('sort', filters.sort)
  const qs = params.toString()

  return useQuery({
    queryKey: ['contracts', filters ?? {}],
    queryFn: () => fetchJson<{ contracts: ContractListItem[] }>(`/api/contracts${qs ? `?${qs}` : ''}`),
  })
}

export function useContract(id: string) {
  return useQuery({
    queryKey: ['contracts', id],
    queryFn: () =>
      fetchJson<{ contract: ContractDetail; activity: Tables<'activity_log'>[] }>(`/api/contracts/${id}`),
    enabled: !!id,
  })
}

export function useUpdateContract(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: UpdateContractFormValues) =>
      fetchJson<{ contract: Tables<'contracts'> }>(`/api/contracts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
      queryClient.invalidateQueries({ queryKey: ['contracts', id] })
    },
  })
}

export function useTerminateContract(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: TerminateContractFormValues) =>
      fetchJson<{ contract: Tables<'contracts'> }>(`/api/contracts/${id}/terminate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
      queryClient.invalidateQueries({ queryKey: ['contracts', id] })
    },
  })
}

export function useInitiateRenewal(id: string) {
  return useMutation({
    mutationFn: () => fetchJson<{ rfp: Tables<'rfps'> }>(`/api/contracts/${id}/renew`, { method: 'POST' }),
  })
}
