'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getCoreRowModel, useReactTable, flexRender, type ColumnDef } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { TableSkeletonRows } from '@/components/ui/table-skeleton'
import { useRequirements, type Requirement } from '@/lib/queries/requirements'

const PRIORITY_STYLES: Record<string, string> = {
  low: 'text-slate-500',
  medium: 'text-foreground',
  high: 'text-amber-600 font-medium',
  critical: 'text-destructive font-medium',
}

export default function RequirementsPage() {
  const router = useRouter()
  const { data, isLoading } = useRequirements()
  const requirements = data?.requirements ?? []

  const columns: ColumnDef<Requirement>[] = [
    { header: 'Title', accessorKey: 'title' },
    { header: 'Department', accessorKey: 'department' },
    {
      header: 'Priority',
      accessorKey: 'priority',
      cell: ({ getValue }) => (
        <span className={PRIORITY_STYLES[getValue() as string] ?? ''}>
          {(getValue() as string).charAt(0).toUpperCase() + (getValue() as string).slice(1)}
        </span>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ getValue }) => <StatusBadge status={getValue() as string} />,
    },
    {
      header: 'Submitted',
      accessorKey: 'created_at',
      cell: ({ getValue }) => new Date(getValue() as string).toLocaleDateString(),
    },
  ]

  const table = useReactTable({ data: requirements, columns, getCoreRowModel: getCoreRowModel() })

  return (
    <div className="px-8 py-8">
      <div className="mb-6 flex items-start justify-between">
        <PageHeader
          title="Requirements"
          description="Procurement requirements raised by Department Heads across the organisation."
        />
        <Button asChild>
          <Link href="/requirements/new">
            <Plus className="size-4" />
            New Requirement
          </Link>
        </Button>
      </div>

      <div className="overflow-hidden rounded border border-border">
        <Table>
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeletonRows columns={columns.length} />
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-12 text-center text-sm text-muted-foreground">
                  No requirements yet
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer bg-card hover:bg-accent/40"
                  onClick={() => router.push(`/requirements/${row.original.id}`)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="text-sm text-foreground">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
