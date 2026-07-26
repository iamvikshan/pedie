"use client"

import { type HttpError, useCan, useInvalidate } from "@refinedev/core"
import { useForm } from "@refinedev/react-hook-form"
import { Controller } from "react-hook-form"
import { Button } from "@components/ui/button"
import { Dropdown, type DropdownOption } from "@components/ui/inputs/dropdown"
import type { PublicOrdersRow } from "@schemas/supazod"
import { OrderStatusBadge } from "../../_components/order-status-badge"

// Statuses a fulfilment operator (orders.write) may set by hand. Refunds are
// gated by orders.refund (finance) and handled elsewhere; the cart/gateway
// states (bag, abandoned, payment_due) are system-managed, not hand-set.
const WRITABLE_STATUSES: PublicOrdersRow["status"][] = [
  "processing",
  "fulfilled",
  "cancelled",
]

function statusLabel(status: string): string {
  const spaced = status.replace(/_/g, " ")
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/**
 * Inline order status transition. Gated by orders.write: staff without it see a
 * read-only badge (accessControlProvider → authorize('orders.write')). The write
 * itself rides Refine's edit form (RHF) against the orders table, then
 * invalidates the receipt view + list so the detail reflects the new status.
 *
 * A single-column status PATCH is generic CRUD, so the Refine form path fits. If
 * transition rules or side-effects (notifications, inventory allocation) land,
 * this graduates to a SECURITY DEFINER set_order_status() RPC via Effect.
 */
export function OrderStatusForm({
  id,
  currentStatus,
}: {
  id: string
  currentStatus: PublicOrdersRow["status"] | null
}) {
  const { data: access } = useCan({ resource: "orders", action: "edit" })
  const invalidate = useInvalidate()

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
    refineCore: { onFinish, formLoading },
  } = useForm<
    PublicOrdersRow,
    HttpError,
    { status: PublicOrdersRow["status"] }
  >({
    refineCoreProps: {
      resource: "orders",
      id,
      action: "edit",
      redirect: false,
      // The detail already loaded this order via vw_order_receipts, so skip the
      // form's own getOne and seed from currentStatus — one fewer round trip.
      queryOptions: { enabled: false },
      onMutationSuccess: () => {
        invalidate({
          resource: "vw_order_receipts",
          invalidates: ["detail"],
          id,
        })
        invalidate({ resource: "orders", invalidates: ["list"] })
      },
    },
    defaultValues: { status: currentStatus ?? "processing" },
  })

  // No write permission → read-only status.
  if (!access?.can) {
    return <OrderStatusBadge status={currentStatus} />
  }

  const values =
    currentStatus && !WRITABLE_STATUSES.includes(currentStatus)
      ? [currentStatus, ...WRITABLE_STATUSES]
      : WRITABLE_STATUSES
  const options: DropdownOption[] = values.map(status => ({
    value: status,
    label: statusLabel(status),
  }))

  return (
    <form
      onSubmit={handleSubmit(values => onFinish(values))}
      className='flex items-center gap-2'
    >
      <div className='w-44'>
        <Controller
          control={control}
          name='status'
          render={({ field }) => (
            <Dropdown
              options={options}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      <Button
        type='submit'
        size='sm'
        variant='secondary'
        status={isSubmitting || formLoading ? "loading" : "idle"}
      >
        Update
      </Button>
    </form>
  )
}
