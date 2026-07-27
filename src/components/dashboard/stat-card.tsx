import type { LucideIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

type StatCardProps = {
  label: string
  value: number | string
  icon: LucideIcon
  isLoading?: boolean
}

export function StatCard({ label, value, icon: Icon, isLoading }: StatCardProps) {
  return (
    <div className="relative rounded border border-border bg-card p-6 shadow-sm">
      <div className="absolute right-6 top-6 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      {isLoading ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <p className="mt-2 font-heading text-3xl text-foreground">{value}</p>
      )}
    </div>
  )
}
