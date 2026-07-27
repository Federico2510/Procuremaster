import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'
import type { RequirementFormValues, UpdateRequirementFormValues } from '@/lib/schemas/requirement'

export type Requirement = Tables<'requirements'> & { profiles: { full_name: string } | null }

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useRequirements(filters?: { status?: string }) {
  const params = new URLSearchParams()
  if (filters?.status) params.set('status', filters.status)
  const qs = params.toString()

  return useQuery({
    queryKey: ['requirements', filters ?? {}],
    queryFn: () => fetchJson<{ requirements: Requirement[] }>(`/api/requirements${qs ? `?${qs}` : ''}`),
  })
}

export function useRequirement(id: string) {
  return useQuery({
    queryKey: ['requirements', id],
    queryFn: () =>
      fetchJson<{ requirement: Requirement; linkedRfp: { id: string; title: string; status: string } | null }>(
        `/api/requirements/${id}`
      ),
    enabled: !!id,
  })
}

export function useCreateRequirement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: RequirementFormValues) =>
      fetchJson<{ requirement: Tables<'requirements'> }>('/api/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requirements'] })
    },
  })
}

export function useUpdateRequirement(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: UpdateRequirementFormValues) =>
      fetchJson<{ requirement: Tables<'requirements'> }>(`/api/requirements/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requirements'] })
      queryClient.invalidateQueries({ queryKey: ['requirements', id] })
    },
  })
}
