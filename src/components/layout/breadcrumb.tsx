import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export type BreadcrumbItem = {
  label: string
  href?: string
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  if (items.length < 2) return null

  // Max 4 levels shown — truncate middle levels with an ellipsis if deeper.
  const visible =
    items.length > 4
      ? [items[0]!, { label: '…' }, ...items.slice(-2)]
      : items

  return (
    <div className="flex h-10 items-center gap-1.5 border-b border-border bg-muted/40 px-8">
      {visible.map((item, index) => {
        const isLast = index === visible.length - 1
        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="size-3.5 text-muted-foreground" />}
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={
                  isLast ? 'text-sm font-medium text-foreground' : 'text-sm text-muted-foreground'
                }
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}
