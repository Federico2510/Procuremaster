'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { Plus, Search as SearchIcon } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { KanbanColumn } from '@/components/pipeline/kanban-column'
import { CreateRfpModal } from '@/components/pipeline/create-rfp-modal'
import { useRfps, useUpdateRfpStatus, type RFP } from '@/lib/queries/rfps'
import { useCurrentRole } from '@/lib/queries/use-current-role'

const COLUMNS: { status: string; title: string }[] = [
  { status: 'requirements_received', title: 'Requirements Received' },
  { status: 'rfp_created', title: 'RFP Created' },
  { status: 'vendors_invited', title: 'Vendors Invited' },
  { status: 'submissions_in', title: 'Submissions In' },
  { status: 'under_evaluation', title: 'Under Evaluation' },
  { status: 'shortlisted', title: 'Shortlisted' },
  { status: 'approval_pending', title: 'Approval Pending' },
  { status: 'contracted', title: 'Contracted' },
  { status: 'archived', title: 'Archived' },
]

export default function PipelinePage() {
  const router = useRouter()
  const role = useCurrentRole()
  const isPm = role === 'procurement_manager'
  const [createOpen, setCreateOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { data, isLoading } = useRfps()
  const updateStatus = useUpdateRfpStatus()

  // Read-only roles get no active sensors, so dnd-kit never starts a drag —
  // simpler and safer than letting the drag begin and silently no-op on drop.
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  const sensors = useSensors(...(isPm ? [pointerSensor] : []))

  const rfps = useMemo(() => {
    const all = data?.rfps ?? []
    if (!search.trim()) return all
    return all.filter((r) => r.title.toLowerCase().includes(search.toLowerCase()))
  }, [data, search])

  const rfpsByStatus = useMemo(() => {
    const map = new Map<string, RFP[]>()
    for (const col of COLUMNS) map.set(col.status, [])
    for (const rfp of rfps) {
      map.get(rfp.status)?.push(rfp)
    }
    return map
  }, [rfps])

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return

    const sourceRfp = rfps.find((r) => r.id === active.id)
    if (!sourceRfp) return

    const targetStatus = COLUMNS.some((c) => c.status === over.id)
      ? (over.id as string)
      : rfps.find((r) => r.id === over.id)?.status

    if (!targetStatus || targetStatus === sourceRfp.status) return

    updateStatus.mutate(
      { id: sourceRfp.id, status: targetStatus },
      {
        onError: () => toast.error('Could not update RFP status'),
      }
    )
  }

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Pipeline"
        description="Track every RFP through the procurement lifecycle, from requirement to signed contract."
        action={
          isPm ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              New RFP
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <div className="relative w-64">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search RFPs…"
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex gap-4 overflow-x-auto bg-muted/30 p-3 pb-4">
          {COLUMNS.map((col) => (
            <div key={col.status} className="min-w-[280px] animate-pulse rounded bg-muted/50 p-3">
              <div className="h-4 w-24 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : (
        <DndContext sensors={sensors} onDragEnd={onDragEnd}>
          <div className="flex gap-4 overflow-x-auto bg-muted/30 p-3 pb-4">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.status}
                status={col.status}
                title={col.title}
                rfps={rfpsByStatus.get(col.status) ?? []}
                onCardClick={(id) => router.push(`/pipeline/rfp/${id}`)}
              />
            ))}
          </div>
        </DndContext>
      )}

      <CreateRfpModal open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}
