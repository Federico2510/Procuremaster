'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { PageSpinner } from '@/components/ui/page-spinner'
import { useActivityFeed } from '@/lib/queries/activity'
import type { Enums } from '@/types'

const ENTITY_TYPES: Enums<'activity_entity'>[] = [
  'rfp',
  'rfp_vendor_entry',
  'submission',
  'document',
  'evaluation',
  'vendor_score',
  'compliance_flag',
  'approval_request',
  'contract',
  'requirement',
  'vendor_account',
]

export default function ActivityPage() {
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const sentinelRef = useRef<HTMLDivElement>(null)

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useActivityFeed({
    ...(entityType ? { entityType } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  })

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      { rootMargin: '200px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  const entries = data?.pages.flatMap((p) => p.activity) ?? []

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Activity"
        description="A live feed of every action taken across RFPs, vendors, and contracts."
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="h-9 rounded border border-input bg-background px-3 text-sm text-foreground"
        >
          <option value="">All types</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-9 rounded border border-input bg-background px-3 text-sm text-foreground"
        />
        <span className="self-center text-sm text-muted-foreground">to</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-9 rounded border border-input bg-background px-3 text-sm text-foreground"
        />
      </div>

      {isLoading ? (
        <PageSpinner />
      ) : entries.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">No activity recorded yet</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div key={entry.id} className="rounded border border-border bg-card p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium capitalize text-foreground">
                  {entry.entity_type.replace(/_/g, ' ')}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">{entry.description}</p>
            </div>
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="h-4" />
      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Loading more…</span>
        </div>
      )}
    </div>
  )
}
