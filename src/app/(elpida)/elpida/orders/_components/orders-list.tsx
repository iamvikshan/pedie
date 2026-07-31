"use client"

import { useTable } from "@refinedev/react-table"
import type { ColumnDef } from "@tanstack/react-table"
import { flexRender } from "@tanstack/react-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components/ui/table"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { formatPrice } from "@lib/format"
import type { PublicOrdersRow } from "@schemas/supazod"
import { OrderStatusBadge } from "./order-status-badge"

const columns: ColumnDef<PublicOrdersRow>[] = [
  {
    accessorKey: "order_number",
    header: "Order",
    // The order number is the row's entry point into the detail/fulfilment view.
    cell: ({ row, getValue }) => (
      <Link
        href={`/elpida/orders/${row.original.id}`}
        className={buttonVariants({
          variant: "link",
          size: "sm",
          className: "px-0 font-mono",
        })}
      >
        {getValue<string | null>() ?? "—"}
      </Link>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ getValue }) => (
      <OrderStatusBadge status={getValue<PublicOrdersRow["status"]>()} />
    ),
  },
  {
    accessorKey: "contact_email",
    header: "Customer",
    cell: ({ getValue }) => getValue<string | null>() ?? "—",
  },
  {
    accessorKey: "total_amount",
    header: "Total",
    cell: ({ getValue }) => (
      <span className='font-mono'>{formatPrice(getValue<number>())}</span>
    ),
  },
  {
    accessorKey: "payment_method",
    header: "Payment",
    cell: ({ getValue }) => (
      <span className='capitalize'>{getValue<string | null>() ?? "—"}</span>
    ),
  },
  {
    accessorKey: "created_at",
    header: "Placed",
    cell: ({ getValue }) =>
      new Date(getValue<string>()).toLocaleDateString("en-KE"),
  },
]

export function OrdersList() {
  const { reactTable, refineCore } = useTable<PublicOrdersRow>({
    columns,
    refineCoreProps: {
      resource: "orders",
      sorters: { initial: [{ field: "created_at", order: "desc" }] },
    },
  })

  const rows = reactTable.getRowModel().rows

  return (
    <div className='mx-auto max-w-7xl space-y-6'>
      <header className='space-y-1'>
        <h1 className='font-heading text-3xl font-extrabold tracking-tight text-foreground'>
          Orders
        </h1>
        <p className='text-sm text-muted-foreground'>
          Every order across the store, newest first.
        </p>
      </header>

      <div className='rounded-lg border border-border bg-card'>
        <Table>
          <TableHeader>
            {reactTable.getHeaderGroups().map(group => (
              <TableRow key={group.id}>
                {group.headers.map(header => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className='py-10 text-center text-sm text-muted-foreground'
                >
                  {refineCore.tableQuery.isLoading
                    ? "Loading orders…"
                    : "No orders yet."}
                </TableCell>
              </TableRow>
            ) : (
              rows.map(row => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map(cell => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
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
