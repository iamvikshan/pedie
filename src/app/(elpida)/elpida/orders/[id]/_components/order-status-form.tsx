"use client"

import { useCan, useInvalidate } from "@refinedev/core"
import { useCallback, useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { Button } from "@components/ui/button"
import { Dropdown, type DropdownOption } from "@components/ui/inputs/dropdown"
import { rpcEffect, runSafe } from "@lib/effect"
import { createClient } from "@lib/supabase/client"
import type { PublicOrdersRow } from "@schemas/supazod"
import { OrderStatusBadge } from "../../_components/order-status-badge"

// Statuses a fulfilment operator (orders.write) may set by hand. Kept in sync
// with public.set_order_status — the RPC rejects anything outside this set.
// Refunds are gated by orders.refund (finance); cart/gateway states (bag,
// abandoned, payment_due) are system-managed.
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
 * read-only badge. The write goes through the set_order_status RPC (SECURITY
 * DEFINER, column-scoped to status, value-validated, re-checks
 * authorize('orders.write')) — not a raw table PATCH — so it is the single,
 * tight staff write path into orders. Runs through Effect at the data boundary.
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

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ status: PublicOrdersRow["status"] }>({
    defaultValues: { status: currentStatus ?? "processing" },
  })

  // No write permission → read-only status.
  if (!access?.can) {
    return <OrderStatusBadge status={currentStatus} />
  }

  const onSubmit = handleSubmit(async ({ status }) => {
    setError(null)
    const supabase = createClient()
    const result = await runSafe(
      rpcEffect(async () => {
        const { data, error: rpcError } = await supabase.rpc(
          "set_order_status",
          { p_order_id: id, p_status: status },
        )
        if (rpcError) throw rpcError
        return data
      }, "set_order_status"),
    )
    if (!result.ok) {
      setError("Could not update the status. Please try again.")
      return
    }
    void invalidate({
      resource: "vw_order_receipts",
      invalidates: ["detail"],
      id,
    })
    void invalidate({ resource: "orders", invalidates: ["list"] })
  })

  const options: DropdownOption[] = useMemo(() => {
    const values =
      currentStatus && !WRITABLE_STATUSES.includes(currentStatus)
        ? [currentStatus, ...WRITABLE_STATUSES]
        : WRITABLE_STATUSES
    return values.map(status => ({
      value: status,
      label: statusLabel(status),
    }))
  }, [currentStatus])

  const renderStatus = useCallback(
    ({
      field,
    }: {
      field: { value: string; onChange: (v: string) => void }
    }) => (
      <Dropdown
        options={options}
        value={field.value}
        onChange={field.onChange}
      />
    ),
    [options],
  )

  const handleSubmitEvent = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => void onSubmit(e),
    [onSubmit],
  )

  return (
    <div className='flex flex-col items-end gap-1'>
      <form onSubmit={handleSubmitEvent} className='flex items-center gap-2'>
        <div className='w-44'>
          <Controller control={control} name='status' render={renderStatus} />
        </div>
        <Button
          type='submit'
          size='sm'
          variant='secondary'
          status={isSubmitting ? "loading" : "idle"}
        >
          Update
        </Button>
      </form>
      {error ? <p className='text-xs text-error'>{error}</p> : null}
    </div>
  )
}
