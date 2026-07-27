import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export type VendorRfpListItem = {
  entryId: string
  rfpId: string
  title: string
  orgName: string
  submissionDeadline: string | null
  status: string
}

export type VendorRfpDetail = {
  title: string
  description: string
  submissionDeadline: string | null
  orgName: string
  vendorStatus: string
  submission: { id: string; status: string; submitted_at: string | null } | null
  documents: { id: string; file_name: string; file_size_bytes: number; extraction_status: string }[]
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Request failed')
  return body
}

export function useVendorRfps() {
  return useQuery({
    queryKey: ['vendor-rfps'],
    queryFn: () => fetchJson<{ rfps: VendorRfpListItem[] }>('/api/vendor/rfps'),
  })
}

export function useVendorRfp(rfpId: string) {
  return useQuery({
    queryKey: ['vendor-rfps', rfpId],
    queryFn: () => fetchJson<VendorRfpDetail>(`/api/vendor/rfps/${rfpId}`),
    enabled: !!rfpId,
  })
}

export function useGetOrCreateSubmission() {
  return useMutation({
    mutationFn: (rfpId: string) =>
      fetchJson<{ submission: { id: string; status: string } }>('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rfpId }),
      }),
  })
}

export function useUploadDocument(submissionId: string, rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`/api/submissions/${submissionId}/documents`, {
        method: 'POST',
        body: formData,
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'Upload failed')
      return body
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-rfps', rfpId] })
    },
  })
}

export function useRemoveDocument(submissionId: string, rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (docId: string) =>
      fetchJson(`/api/submissions/${submissionId}/documents/${docId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-rfps', rfpId] })
    },
  })
}

export function useSubmitProposal(rfpId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (submissionId: string) =>
      fetchJson(`/api/submissions/${submissionId}/submit`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-rfps', rfpId] })
    },
  })
}
