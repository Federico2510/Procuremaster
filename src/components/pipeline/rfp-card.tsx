'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Calendar, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RFP } from '@/lib/queries/rfps'

export function RfpCard({ rfp, onClick }: { rfp: RFP; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: rfp.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const deadline = rfp.submission_deadline ? new Date(rfp.submission_deadline) : null
  const isPastDeadline = deadline ? deadline.getTime() < Date.now() : false

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={cn(
        'cursor-pointer rounded border border-border bg-card p-4 shadow-sm transition-all duration-150 hover:border-primary/30 hover:shadow-md',
        isDragging && 'rotate-1 scale-[1.02] opacity-50 shadow-lg'
      )}
    >
      <p className="text-sm font-medium text-foreground">{rfp.title}</p>
      <span className="mt-1 inline-block rounded-sm bg-accent px-2 py-0.5 text-xs text-accent-foreground">
        {rfp.department}
      </span>
      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        {deadline && (
          <span className={cn('flex items-center gap-1', isPastDeadline && 'text-destructive')}>
            <Calendar className="size-3" />
            {deadline.toLocaleDateString()}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Users className="size-3" />
          {rfp.vendor_count}
        </span>
      </div>
    </div>
  )
}
