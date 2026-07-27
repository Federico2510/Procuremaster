import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'
import type { RFPFormValues } from '@/lib/schemas/rfp'
import type { VendorInviteFormValues } from '@/lib/schemas/vendor-invite'

export type RFP = Tables<'rfps'> & { vendor_count: number }
export type VendorEntry = Tables<'rfp_vendor_entries'> & {
  vendor_accounts: Pick<Tables<'vendor_accounts'>, 'id' | 'company_name' | 'contact_name' | 'email'>
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useRfps(filters?: { status?: string; department?: string; search?: string; limit?: number }) {
  const params = new URLSearchParams()
  if (filters?.status) params.set('status', filters.status)
  if (filters?.department) params.set('department', filters.department)
  if (filters?.search) params.set('search', filters.search)
  if (filters?.limit) params.set('limit', String(filters.limit))
  const qs = params.toString()

  return useQuery({
    queryKey: ['rfps', filters ?? {}],
    queryFn: () => fetchJson<{ rfps: RFP[] }>(`/api/rfps${qs ? `?${qs}` : ''}`),
  })
}

export function useRfp(id: string) {
  return useQuery({
    queryKey: ['rfps', id],
    queryFn: () => fetchJson<{ rfp: Tables<'rfps'>; vendors: VendorEntry[] }>(`/api/rfps/${id}`),
    enabled: !!id,
  })
}

export function useCreateRfp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: RFPFormValues) =>
      fetchJson<{ rfp: Tables<'rfps'> }>('/api/rfps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps'] })
    },
  })
}

export function useUpdateRfpStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      fetchJson(`/api/rfps/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps'] })
    },
  })
}

export function useUpdateRfp(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: Partial<RFPFormValues>) =>
      fetchJson<{ rfp: Tables<'rfps'> }>(`/api/rfps/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps'] })
      queryClient.invalidateQueries({ queryKey: ['rfps', id] })
    },
  })
}

export function useInviteVendor(rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: VendorInviteFormValues) =>
      fetchJson(`/api/rfps/${rfpId}/invite-vendor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId] })
      queryClient.invalidateQueries({ queryKey: ['activity', 'rfp', rfpId] })
    },
  })
}
