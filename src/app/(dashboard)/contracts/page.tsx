'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getCoreRowModel, useReactTable, flexRender, type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/layout/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { TableSkeletonRows } from '@/components/ui/table-skeleton'
import { cn } from '@/lib/utils'
import { useContracts, type ContractListItem } from '@/lib/queries/contracts'

const STATUS_TABS = [
  { value: undefined, label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'expiring_soon', label: 'Expiring Soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'terminated', label: 'Terminated' },
] as const

function daysRemaining(endDate: string) {
  return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

function daysRemainingColor(days: number, status: string) {
  if (status === 'terminated' || status === 'expired' || days < 0) return 'text-destructive font-medium'
  if (status === 'expiring_soon') return 'text-amber-600 font-medium'
  return 'text-foreground'
}

export default function ContractsPage() {
  const router = useRouter()
  const [status, setStatus] = useState<string | undefined>(undefined)
  const { data, isLoading } = useContracts(status ? { status } : {})
  const contracts = data?.contracts ?? []

  const columns: ColumnDef<ContractListItem>[] = [
    { header: 'Contract', accessorKey: 'title' },
    {
      header: 'Vendor',
      id: 'vendor',
      accessorFn: (row) => row.vendor_accounts?.company_name ?? '—',
    },
    {
      header: 'Value',
      accessorKey: 'value',
      cell: ({ getValue, row }) => {
        const v = getValue() as number | null
        return v !== null ? `${row.original.currency} ${v.toLocaleString()}` : '—'
      },
    },
    {
      header: 'Start',
      accessorKey: 'start_date',
      cell: ({ getValue }) => new Date(getValue() as string).toLocaleDateString(),
    },
    {
      header: 'End',
      accessorKey: 'end_date',
      cell: ({ getValue }) => new Date(getValue() as string).toLocaleDateString(),
    },
    {
      header: 'Days Remaining',
      id: 'daysRemaining',
      cell: ({ row }) => {
        const days = daysRemaining(row.original.end_date)
        return <span className={daysRemainingColor(days, row.original.status)}>{days}</span>
      },
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ getValue }) => <StatusBadge status={getValue() as string} />,
    },
  ]

  const table = useReactTable({ data: contracts, columns, getCoreRowModel: getCoreRowModel() })

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Contracts"
        description="Active, expiring, and past contracts across your vendor relationships."
      />

      <div className="mb-4 flex gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.label}
            onClick={() => setStatus(tab.value)}
            className={cn(
              'rounded-sm px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              status === tab.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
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
                  No contracts yet
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer bg-card hover:bg-accent/40"
                  onClick={() => router.push(`/contracts/${row.original.id}`)}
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
