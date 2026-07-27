import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'
import type { SaveCriteriaFormValues } from '@/lib/schemas/evaluation'

export type SuggestedCriterion = { name: string; description: string; weight: number }

export type ReportVendor = {
  vendorAccountId: string
  companyName: string
  scores: {
    criterionId: string
    criterionName: string
    weight: number
    aiScore: number | null
    aiReasoning: string | null
    overrideScore: number | null
    effectiveScore: number | null
  }[]
  weightedScore: number
  complianceFlags: { high: number; medium: number; low: number; total: number }
  keyTerms: Record<string, unknown>
}

export type ReportData = {
  rfp: { id: string; title: string }
  evaluation: Tables<'evaluations'>
  criteria: { id: string; name: string; weight: number; sort_order: number }[]
  vendors: ReportVendor[]
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useEvaluation(rfpId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['evaluations', rfpId],
    queryFn: () =>
      fetchJson<{ evaluation: Tables<'evaluations'>; criteria: Tables<'evaluation_criteria'>[] }>(
        `/api/evaluations/${rfpId}`
      ),
    enabled: (options?.enabled ?? true) && !!rfpId,
  })
}

export function useSuggestCriteria(rfpId: string) {
  return useMutation({
    mutationFn: () =>
      fetchJson<{ criteria: SuggestedCriterion[] }>(`/api/process/suggest-criteria/${rfpId}`, {
        method: 'POST',
      }),
  })
}

export function useSaveCriteria(rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: SaveCriteriaFormValues) =>
      fetchJson<{ evaluation: Tables<'evaluations'>; criteria: Tables<'evaluation_criteria'>[] }>(
        `/api/evaluations/${rfpId}/criteria`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations', rfpId] })
    },
  })
}

export function useRunScoring(rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (evaluationId: string) =>
      fetchJson<{ evaluation: Tables<'evaluations'>; errors: string[]; submissionIds: string[] }>(
        `/api/process/score/${evaluationId}`,
        { method: 'POST' }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations', rfpId] })
      queryClient.invalidateQueries({ queryKey: ['rfps', rfpId] })
    },
  })
}

export function useRunCompliance() {
  return useMutation({
    mutationFn: (submissionId: string) =>
      fetchJson(`/api/process/compliance/${submissionId}`, { method: 'POST' }),
  })
}

export function useReport(rfpId: string) {
  return useQuery({
    queryKey: ['reports', rfpId],
    queryFn: () => fetchJson<ReportData>(`/api/reports/${rfpId}`),
    enabled: !!rfpId,
  })
}

export function useGenerateReport(rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (evaluationId: string) =>
      fetchJson(`/api/process/report/${evaluationId}`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports', rfpId] })
      queryClient.invalidateQueries({ queryKey: ['evaluations', rfpId] })
    },
  })
}
