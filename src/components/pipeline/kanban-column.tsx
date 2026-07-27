'use client'

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { RfpCard } from './rfp-card'
import type { RFP } from '@/lib/queries/rfps'

type KanbanColumnProps = {
  status: string
  title: string
  rfps: RFP[]
  onCardClick: (id: string) => void
}

export function KanbanColumn({ status, title, rfps, onCardClick }: KanbanColumnProps) {
  const { setNodeRef } = useDroppable({ id: status })

  return (
    <div className="flex min-w-[280px] flex-col gap-2 rounded bg-muted/50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <span className="rounded-full bg-border px-2 py-0.5 text-xs font-medium text-foreground">
          {rfps.length}
        </span>
      </div>
      <div ref={setNodeRef} className="flex min-h-[120px] flex-col gap-2">
        <SortableContext items={rfps.map((r) => r.id)} strategy={verticalListSortingStrategy}>
          {rfps.map((rfp) => (
            <RfpCard key={rfp.id} rfp={rfp} onClick={() => onCardClick(rfp.id)} />
          ))}
        </SortableContext>
      </div>
    </div>
  )
}
