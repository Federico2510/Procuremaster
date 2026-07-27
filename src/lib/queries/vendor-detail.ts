import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'

export type VendorScoreWithCriterion = Tables<'vendor_scores'> & {
  evaluation_criteria: Pick<Tables<'evaluation_criteria'>, 'name' | 'description' | 'weight' | 'sort_order'>
}

export type VendorDetailData = {
  vendorStatus: string
  submission: { id: string; status: string } | null
  documents: Tables<'documents'>[]
  complianceFlags: Tables<'compliance_flags'>[]
  evaluationStatus: string
  scores: VendorScoreWithCriterion[]
  activity: Tables<'activity_log'>[]
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useVendorDetail(rfpId: string, vendorId: string, options?: { poll?: boolean }) {
  return useQuery({
    queryKey: ['rfps', rfpId, 'vendor', vendorId],
    queryFn: () => fetchJson<VendorDetailData>(`/api/rfps/${rfpId}/vendor/${vendorId}`),
    enabled: !!rfpId && !!vendorId,
    refetchInterval: (query) => {
      if (!options?.poll) return false
      const hasProcessing = query.state.data?.documents.some((d) => d.extraction_status === 'processing')
      return hasProcessing ? 5000 : false
    },
  })
}

export function useRetryDocument(rfpId: string, vendorId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (documentId: string) =>
      fetchJson(`/api/process/document/${documentId}`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId, 'vendor', vendorId] })
    },
  })
}

export function useAcknowledgeFlag(rfpId: string, vendorId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ flagId, status }: { flagId: string; status: 'acknowledged' | 'escalated' }) =>
      fetchJson(`/api/compliance-flags/${flagId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId, 'vendor', vendorId] })
    },
  })
}

export type VendorNote = Tables<'vendor_notes'> & { profiles: { full_name: string } }

export function useVendorNotes(rfpId: string, vendorId: string) {
  return useQuery({
    queryKey: ['rfps', rfpId, 'vendor', vendorId, 'notes'],
    queryFn: () => fetchJson<{ notes: VendorNote[] }>(`/api/rfps/${rfpId}/vendor/${vendorId}/notes`),
    enabled: !!rfpId && !!vendorId,
  })
}

export function useAddVendorNote(rfpId: string, vendorId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (noteText: string) =>
      fetchJson(`/api/rfps/${rfpId}/vendor/${vendorId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noteText }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId, 'vendor', vendorId, 'notes'] })
    },
  })
}

export function useOverrideScore(rfpId: string, vendorId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      scoreId,
      overrideScore,
      overrideJustification,
    }: {
      scoreId: string
      overrideScore: number
      overrideJustification: string
    }) =>
      fetchJson(`/api/scores/${scoreId}/override`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ overrideScore, overrideJustification }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId, 'vendor', vendorId] })
    },
  })
}
