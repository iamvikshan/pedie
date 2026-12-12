import { Badge, type BadgeProps } from "@components/ui/badge"
import type { PublicOrdersRow } from "@schemas/supazod"

// Maps each order lifecycle state to a Badge tone. Keyed by the supazod status
// union, so a new DB status stops compiling here until it's given a tone.
const STATUS_VARIANT: Record<
  PublicOrdersRow["status"],
  NonNullable<BadgeProps["variant"]>
> = {
  bag: "outline",
  abandoned: "outline",
  payment_due: "warning",
  processing: "info",
  fulfilled: "success",
  cancelled: "destructive",
  refunded: "secondary",
  paid_refund_required: "destructive",
}

/**
 * The same tone, as a dot colour.
 *
 * Kept beside STATUS_VARIANT deliberately: a status has ONE tone, and the badge
 * and the select dot must not drift apart. Both are keyed by the supazod status
 * union, so a new DB status stops compiling in both places at once.
 */
export const STATUS_DOT: Record<PublicOrdersRow["status"], string> = {
  bag: "bg-muted-foreground",
  abandoned: "bg-muted-foreground",
  payment_due: "bg-warning",
  processing: "bg-info",
  fulfilled: "bg-success",
  cancelled: "bg-destructive",
  refunded: "bg-secondary-foreground",
  paid_refund_required: "bg-destructive",
}

/** Order status pill, shared by the orders list and the order detail. */
export function OrderStatusBadge({
  status,
}: {
  status: PublicOrdersRow["status"] | null
}) {
  if (!status) {
    return (
      <Badge variant='outline' className='capitalize'>
        —
      </Badge>
    )
  }
  return (
    <Badge variant={STATUS_VARIANT[status]} className='capitalize'>
      {status.replace(/_/g, " ")}
    </Badge>
  )
}
