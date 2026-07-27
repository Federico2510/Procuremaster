'use client'

import { useEffect, useState } from 'react'
import { Loader2, Plus, X, Sparkles, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useSuggestCriteria, useSaveCriteria, useRunScoring, useRunCompliance } from '@/lib/queries/evaluation'

type CriterionRow = { id?: string; name: string; description?: string; weight: number }

export function EvaluationSetupModal({
  rfpId,
  open,
  onOpenChange,
}: {
  rfpId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [criteria, setCriteria] = useState<CriterionRow[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)

  const suggestCriteria = useSuggestCriteria(rfpId)
  const saveCriteria = useSaveCriteria(rfpId)
  const runScoring = useRunScoring(rfpId)
  const runCompliance = useRunCompliance()

  useEffect(() => {
    if (!open) {
      setHasLoaded(false)
      setCriteria([])
      return
    }
    if (hasLoaded) return
    setHasLoaded(true)
    suggestCriteria.mutate(undefined, {
      onSuccess: (data) => {
        setCriteria(data.criteria.map((c) => ({ name: c.name, description: c.description, weight: c.weight })))
      },
      onError: () => {
        setCriteria([])
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const total = criteria.reduce((sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0), 0)
  const isValidTotal = Math.abs(total - 100) < 0.01
  const isConfirming = saveCriteria.isPending || runScoring.isPending || runCompliance.isPending

  function updateRow(index: number, patch: Partial<CriterionRow>) {
    setCriteria((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  function removeRow(index: number) {
    setCriteria((rows) => rows.filter((_, i) => i !== index))
  }

  function addRow() {
    setCriteria((rows) => [...rows, { name: '', weight: 0 }])
  }

  async function onConfirm() {
    if (criteria.some((c) => !c.name.trim())) {
      toast.error('Every criterion needs a name')
      return
    }

    try {
      const saved = await saveCriteria.mutateAsync({
        criteria: criteria.map((c) => ({ id: c.id, name: c.name, description: c.description, weight: c.weight })),
      })

      const scoreResult = await runScoring.mutateAsync(saved.evaluation.id)

      if (scoreResult.submissionIds.length > 0) {
        await Promise.allSettled(scoreResult.submissionIds.map((id) => runCompliance.mutateAsync(id)))
      }

      toast.success('Vendors scored successfully')
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not complete evaluation setup')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-violet-500" />
            Set Up Evaluation
          </DialogTitle>
          <DialogDescription>
            Review the AI-suggested scoring criteria, adjust weights, then confirm to start scoring all
            submitted vendors.
          </DialogDescription>
        </DialogHeader>

        {suggestCriteria.isPending ? (
          <div className="flex flex-col items-center gap-2 py-16">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Analysing vendor submissions…</p>
          </div>
        ) : suggestCriteria.isError && criteria.length === 0 ? (
          <div className="space-y-4 py-8 text-center">
            <p className="flex items-center justify-center gap-1.5 text-sm text-destructive">
              <AlertCircle className="size-4" />
              {suggestCriteria.error instanceof Error
                ? suggestCriteria.error.message
                : 'Could not generate AI suggestions'}
            </p>
            <Button variant="outline" onClick={addRow}>
              <Plus className="size-4" />
              Start with a blank criterion
            </Button>
          </div>
        ) : (
          <div className="space-y-3 py-2">
            {criteria.map((row, index) => (
              <div key={index} className="flex items-start gap-2 rounded border border-border p-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Criterion Name</Label>
                  <Input value={row.name} onChange={(e) => updateRow(index, { name: e.target.value })} />
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs text-muted-foreground">Weight %</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={row.weight}
                    onChange={(e) => updateRow(index, { weight: Number(e.target.value) })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  className="mt-6 flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-destructive"
                  title="Remove criterion"
                  aria-label="Remove criterion"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}

            <Button variant="outline" size="sm" onClick={addRow}>
              <Plus className="size-4" />
              Add Criterion
            </Button>

            <div
              className={cn(
                'flex items-center justify-between rounded border px-4 py-2.5 text-sm font-medium',
                isValidTotal
                  ? 'border-green-200 bg-green-50 text-green-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              )}
            >
              <span>Total Weight</span>
              <span>{total.toFixed(1)}% {isValidTotal ? '' : '(must equal 100%)'}</span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isConfirming}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!isValidTotal || criteria.length === 0 || isConfirming || suggestCriteria.isPending}
          >
            {isConfirming && <Loader2 className="size-4 animate-spin" />}
            {isConfirming ? 'Scoring vendors…' : 'Confirm and Start Scoring'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
