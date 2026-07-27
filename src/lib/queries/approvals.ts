import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Tables } from '@/types'
import type { CreateApprovalFormValues, DecideApprovalFormValues } from '@/lib/schemas/approval'
import type { ReportData } from '@/lib/queries/evaluation'

export type ApprovalListItem = Tables<'approval_requests'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
  submitter: { full_name: string } | null
}

export type ApprovalDetail = Tables<'approval_requests'> & {
  rfps: { title: string } | null
  vendor_accounts: { company_name: string } | null
  submitter: { full_name: string } | null
  approver: { full_name: string } | null
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useApprovals(scope: 'pending' | 'all') {
  return useQuery({
    queryKey: ['approvals', scope],
    queryFn: () => fetchJson<{ approvals: ApprovalListItem[] }>(`/api/approvals?scope=${scope}`),
  })
}

export function useApproval(id: string) {
  return useQuery({
    queryKey: ['approvals', 'detail', id],
    queryFn: () =>
      fetchJson<{
        approval: ApprovalDetail
        escalatedFlags: Tables<'compliance_flags'>[]
        report: ReportData | null
      }>(`/api/approvals/${id}`),
    enabled: !!id,
  })
}

export function useCreateApproval() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: CreateApprovalFormValues) =>
      fetchJson<{ approval: Tables<'approval_requests'> }>('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] })
      queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
  })
}

export function useDecideApproval(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: DecideApprovalFormValues) =>
      fetchJson(`/api/approvals/${id}/decide`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] })
      queryClient.invalidateQueries({ queryKey: ['approvals', 'detail', id] })
      queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
  })
}

export function useRecallApproval(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => fetchJson(`/api/approvals/${id}/recall`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] })
      queryClient.invalidateQueries({ queryKey: ['approvals', 'detail', id] })
      queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
  })
}
