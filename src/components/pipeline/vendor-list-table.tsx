'use client'

import { useRouter } from 'next/navigation'
import { getCoreRowModel, useReactTable, flexRender, type ColumnDef } from '@tanstack/react-table'
import { MoreHorizontal } from 'lucide-react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import type { VendorEntry } from '@/lib/queries/rfps'

type VendorListTableProps = {
  rfpId: string
  vendors: VendorEntry[]
}

export function VendorListTable({ rfpId, vendors }: VendorListTableProps) {
  const router = useRouter()

  const columns: ColumnDef<VendorEntry>[] = [
    {
      header: 'Vendor Name',
      accessorFn: (row) => row.vendor_accounts.company_name,
      id: 'name',
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ getValue }) => <StatusBadge status={getValue() as string} />,
    },
    {
      header: 'Documents',
      id: 'documents',
      cell: () => <span className="text-muted-foreground">—</span>,
    },
    {
      header: 'Compliance Flags',
      id: 'flags',
      cell: () => <span className="text-muted-foreground">—</span>,
    },
    {
      header: 'Score',
      id: 'score',
      cell: () => <span className="text-muted-foreground">—</span>,
    },
    {
      header: '',
      id: 'actions',
      cell: () => (
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label="More actions"
          className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </button>
      ),
    },
  ]

  const table = useReactTable({
    data: vendors,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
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
          {table.getRowModel().rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-12 text-center text-sm text-muted-foreground">
                No vendors invited yet
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className="cursor-pointer bg-card hover:bg-accent/40"
                onClick={() => router.push(`/pipeline/rfp/${rfpId}/vendor/${row.original.vendor_accounts.id}`)}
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
  )
}
