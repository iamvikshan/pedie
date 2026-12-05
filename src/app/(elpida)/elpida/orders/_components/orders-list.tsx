"use client"

import { useTable as useRefineTable } from "@refinedev/core"
import {
  type ColumnDef,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components/ui/table"
import {
  CardFrame,
  CardFrameFooter,
  CardFrameHeader,
  CardFrameTitle,
} from "@components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@components/ui/empty"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@components/ui/pagination"
import { Skeleton } from "@components/ui/skeleton"
import { Tabs, TabsList, TabsTab } from "@components/ui/tabs"
import { Button } from "@components/ui/button"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { formatPrice } from "@lib/format"
import { publicVwOrderReceiptsRowSchema } from "@schemas/supazod"
import { OrderStatusBadge } from "./order-status-badge"
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconReceiptOff,
  IconSelector,
} from "@tabler/icons-react"
import React, { useCallback } from "react"

/** Columns the operator can reorder the list by. */
const SORTABLE = new Set(["order_number", "total_due", "created_at"])

/**
 * Operational buckets. `bag` and `abandoned` are pre-order states, so they stay
 * reachable through "All" rather than getting a tab of their own.
 *
 * These deliberately carry NO count badges. The particle this follows
 * (`p-tabs-10`) puts a count beside every label, but an honest per-status count
 * needs a grouped query: `result.total` only ever describes the ACTIVE filter,
 * so reusing it would print the same number on every tab. The structure is here
 * and only wants the data.
 */
const STATUS_TABS = [
  { label: "All", value: "all" },
  { label: "Payment due", value: "payment_due" },
  { label: "Processing", value: "processing" },
  { label: "Fulfilled", value: "fulfilled" },
  { label: "Cancelled", value: "cancelled" },
] as const

const orderListRowSchema = publicVwOrderReceiptsRowSchema.extend({
  id: publicVwOrderReceiptsRowSchema.shape.id.unwrap(),
})
type OrderListRow = ReturnType<typeof orderListRowSchema.parse>

const features = tableFeatures({})

const columns: ColumnDef<typeof features, OrderListRow>[] = [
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
      <OrderStatusBadge status={getValue<OrderListRow["status"]>()} />
    ),
  },
  {
    accessorKey: "customer_email",
    header: "Customer",
    cell: ({ getValue }) => getValue<string | null>() ?? "—",
  },
  {
    accessorKey: "total_due",
    header: "Total",
    cell: ({ getValue }) => (
      <span className='font-mono'>
        {formatPrice(getValue<number | null>() ?? 0)}
      </span>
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
      (() => {
        const placed = getValue<string | null>()
        return placed ? new Date(placed).toLocaleDateString("en-KE") : "—"
      })(),
  },
]

/**
 * A sortable column header. Extracted so the click handler can be memoised
 * against its own `field` — building `() => toggleSort(field)` inside the header
 * map allocates a new function for every column on every render.
 */
function SortableHeader({
  field,
  label,
  order,
  onToggle,
}: {
  field: string
  label: React.ReactNode
  order: "asc" | "desc" | undefined
  onToggle: (field: string) => void
}) {
  const handle = useCallback(() => {
    onToggle(field)
  }, [onToggle, field])

  return (
    <Button
      variant='ghost'
      size='sm'
      onClick={handle}
      aria-label={`Sort by ${field.replace(/_/g, " ")}`}
      className='-mx-2 gap-1'
    >
      {label}
      {order === undefined ? (
        <IconSelector className='opacity-50' />
      ) : order === "asc" ? (
        <IconChevronUp />
      ) : (
        <IconChevronDown />
      )}
    </Button>
  )
}

/** Placeholder rows so the table keeps its shape while the first page loads. */
function LoadingRows({ rows, cols }: { rows: number; cols: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <TableRow key={r}>
          {Array.from({ length: cols }, (__, c) => (
            <TableCell key={c}>
              <Skeleton className='h-4 w-full max-w-32' />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  )
}

export function OrdersList() {
  const {
    setSorters,
    sorters,
    setFilters,
    filters,
    currentPage,
    setCurrentPage,
    pageCount,
    result,
    tableQuery,
  } = useRefineTable<OrderListRow>({
    resource: "vw_order_receipts",
    sorters: { initial: [{ field: "created_at", order: "desc" }] },
    pagination: { pageSize: 20 },
  })

  const reactTable = useTable<typeof features, OrderListRow>({
    features,
    data: result.data,
    columns,
  })

  const rows = reactTable.getRowModel().rows
  const isLoading = tableQuery.isLoading
  const total = result.total ?? 0

  // Sorting is SERVER side — refine owns it, so a header toggles `setSorters`
  // rather than TanStack's client-side sorted row model. Sorting a single page
  // of twenty rows in the browser would silently reorder only what is on screen.
  const toggleSort = useCallback(
    (field: string) => {
      const active = sorters.find(s => s.field === field)
      setSorters([{ field, order: active?.order === "asc" ? "desc" : "asc" }])
      setCurrentPage(1)
    },
    [sorters, setSorters, setCurrentPage],
  )

  const activeStatus =
    (filters.find(f => "field" in f && f.field === "status")?.value as
      | string
      | undefined) ?? "all"

  const handlePrev = useCallback(() => {
    setCurrentPage(currentPage - 1)
  }, [setCurrentPage, currentPage])

  const handleNext = useCallback(() => {
    setCurrentPage(currentPage + 1)
  }, [setCurrentPage, currentPage])

  const onStatusChange = useCallback(
    (value: unknown) => {
      const next = String(value)
      setFilters(
        next === "all"
          ? []
          : [{ field: "status", operator: "eq", value: next }],
      )
      setCurrentPage(1)
    },
    [setFilters, setCurrentPage],
  )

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

      <Tabs value={activeStatus} onValueChange={onStatusChange}>
        <TabsList>
          {STATUS_TABS.map(t => (
            <TabsTab key={t.value} value={t.value}>
              {t.label}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>

      <CardFrame>
        <CardFrameHeader>
          <CardFrameTitle>
            {isLoading
              ? "Loading orders…"
              : `${total.toString()} ${total === 1 ? "order" : "orders"}`}
          </CardFrameTitle>
        </CardFrameHeader>

        <Table>
          <TableHeader>
            {reactTable.getHeaderGroups().map(group => (
              <TableRow key={group.id}>
                {group.headers.map(header => {
                  const field = header.column.id
                  const sortable = SORTABLE.has(field)
                  const active = sorters.find(s => s.field === field)
                  const label = header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                  return (
                    <TableHead key={header.id}>
                      {sortable ? (
                        <SortableHeader
                          field={field}
                          label={label}
                          order={active?.order}
                          onToggle={toggleSort}
                        />
                      ) : (
                        label
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <LoadingRows rows={8} cols={columns.length} />
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className='p-0'>
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant='icon'>
                        <IconReceiptOff />
                      </EmptyMedia>
                      <EmptyTitle>No orders here</EmptyTitle>
                      <EmptyDescription>
                        {activeStatus === "all"
                          ? "Orders will appear as soon as customers check out."
                          : "Nothing in this status right now. Try another tab."}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              rows.map(row => (
                <TableRow key={row.id}>
                  {row.getAllCells().map(cell => (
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

        {/* Pagination was simply MISSING: every order in the store rendered in
            one unbounded list. refine paginates server side, so this drives
            `setCurrentPage` rather than a client-side row model. */}
        {pageCount > 1 && (
          <CardFrameFooter className='justify-between gap-2 p-2'>
            <p className='px-2 text-sm text-muted-foreground'>
              Page {currentPage} of {pageCount}
            </p>
            <Pagination className='mx-0 w-auto'>
              <PaginationContent>
                <PaginationItem>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={currentPage <= 1}
                    onClick={handlePrev}
                  >
                    <IconChevronLeft />
                    Previous
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={currentPage >= pageCount}
                    onClick={handleNext}
                  >
                    Next
                    <IconChevronRight />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </CardFrameFooter>
        )}
      </CardFrame>
    </div>
  )
}
