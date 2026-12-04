"use client"

import { cn } from "@utils/cn"

import { useCan, useInvalidate } from "@refinedev/core"
import { type SyntheticEvent, useCallback, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { Button } from "@components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@components/ui/select"
import { Effect, Exit, rpcEffect } from "@lib/effect"
import { createClient } from "@lib/supabase/client"
import type { PublicOrdersRow } from "@schemas/supazod"
import {
  STATUS_DOT,
  OrderStatusBadge,
} from "../../_components/order-status-badge"

// Statuses a fulfilment operator (orders.write) may set by hand — kept in sync
// with public.set_order_status, which rejects anything outside this set. Refunds
// are gated by orders.refund (finance); cart/gateway states (bag, abandoned,
// payment_due) are system-managed and only ever shown read-only here.
const WRITABLE_STATUSES = ["processing", "fulfilled", "cancelled"] as const
type WritableStatus = (typeof WRITABLE_STATUSES)[number]

function isWritableStatus(
  status: PublicOrdersRow["status"] | null,
): status is WritableStatus {
  return (
    status !== null && (WRITABLE_STATUSES as readonly string[]).includes(status)
  )
}

function statusLabel(status: string): string {
  const spaced = status.replace(/_/g, " ")
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const STATUS_OPTIONS = WRITABLE_STATUSES.map(status => ({
  value: status,
  label: statusLabel(status),
}))

/**
 * The status control itself. Split out so its change handler can be memoised
 * against react-hook-form's stable `field.onChange` rather than rebuilt inside
 * the Controller render prop on every render.
 */
function StatusSelect({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const handleValueChange = useCallback(
    // Base UI emits `string | null` (it supports clearing); our status field is
    // never empty, so ignore a null and keep the current selection.
    (next: string | null) => {
      if (next !== null) onChange(next)
    },
    [onChange],
  )

  return (
    <Select value={value} onValueChange={handleValueChange}>
      <SelectTrigger aria-label='Order status'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map(option => (
          <SelectItem key={option.value} value={option.value}>
            {/* p-select-14's status-dot pattern. The colour comes from the same
                map the status Badge uses, so the dropdown and the badge cannot
                disagree about what "processing" looks like. */}
            <span
              aria-hidden='true'
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                STATUS_DOT[option.value],
              )}
            />
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Inline order status transition. Renders a read-only badge unless the caller
 * holds orders.write AND the order is already in a hand-transitionable state, so
 * the control never offers a transition the set_order_status RPC would reject
 * (system states bag/abandoned/payment_due are shown read-only).
 *
 * This is UX only — the rule itself is enforced in the DB: set_order_status is
 * SECURITY DEFINER, re-checks authorize('orders.write'), and validates BOTH the
 * source and target status (an unpaid bag/payment_due order can never be marked
 * fulfilled, even by a direct RPC call). Called via Effect.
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
  const [error, setError] = useState<string | null>(null)

  const writable = isWritableStatus(currentStatus)
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ status: WritableStatus }>({
    // `values` (not defaultValues) re-syncs the control when currentStatus
    // changes after a successful write + cache invalidation — no stale selection.
    values: { status: writable ? currentStatus : WRITABLE_STATUSES[0] },
  })

  const onSubmit = useCallback(
    async ({ status }: { status: WritableStatus }) => {
      setError(null)
      const supabase = createClient()
      const exit = await Effect.runPromiseExit(
        rpcEffect(async () => {
          const { data, error: rpcError } = await supabase.rpc(
            "set_order_status",
            { p_order_id: id, p_status: status },
          )
          if (rpcError) throw rpcError
          return data
        }, "set_order_status"),
      )
      if (Exit.isFailure(exit)) {
        setError("Could not update the status. Please try again.")
        return
      }
      void invalidate({
        resource: "vw_order_receipts",
        invalidates: ["detail"],
        id,
      })
      void invalidate({ resource: "orders", invalidates: ["list"] })
    },
    [id, invalidate],
  )

  const handleSubmitEvent = useCallback(
    (e: SyntheticEvent<HTMLFormElement>) => {
      void handleSubmit(onSubmit)(e)
    },
    [handleSubmit, onSubmit],
  )

  const renderStatus = useCallback(
    ({
      field,
    }: {
      field: { value: string; onChange: (value: string) => void }
    }) => <StatusSelect value={field.value} onChange={field.onChange} />,
    [],
  )

  // Read-only when the caller can't write, or the order sits in a system-managed
  // state that isn't hand-transitionable.
  if (!access?.can || !writable) {
    return <OrderStatusBadge status={currentStatus} />
  }

  return (
    <div className='flex flex-col items-end gap-1'>
      <form onSubmit={handleSubmitEvent} className='flex items-center gap-2'>
        <Controller control={control} name='status' render={renderStatus} />
        <Button
          type='submit'
          size='sm'
          variant='secondary'
          loading={isSubmitting}
        >
          Save
        </Button>
      </form>
      {error ? <p className='text-xs text-destructive'>{error}</p> : null}
    </div>
  )
}
