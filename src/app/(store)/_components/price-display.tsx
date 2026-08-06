import { getDisplayPricing } from "@/lib/format/price"
import { formatPrice } from "@/lib/format"
import { IconFlame } from "@tabler/icons-react"
import type { DbPricingFields } from "@/lib/format/price"
import { Badge } from "@components/ui/badge"

export type PriceDisplayProps = {
  variant?: "card" | "detail"
  row?: DbPricingFields | null
  pricing?: DbPricingFields
  isPreorder?: boolean
  // DB-computed preorder deposit for the selected offer. The UI never
  // calculates it (Batch 3a). Null/undefined for non-preorder offers.
  deposit?: number | null | undefined
  className?: string
}

// --- Style & Label Helpers ---

function getSemanticStyles(badgeType: string | null | undefined) {
  switch (badgeType) {
    case "flash_sale":
    case "deal":
      // Type A: Urgent Pedie Discount (Red)
      return { text: "text-destructive", bg: "bg-destructive/15" }
    case "savings":
      // Type B: Market Comparison (Green / Success)
      return { text: "text-success", bg: "bg-success/15" }
    default:
      // Standard Pricing
      return { text: "text-foreground", bg: "bg-transparent" }
  }
}

function getDetailLabel(badgeType: string | null | undefined) {
  switch (badgeType) {
    case "flash_sale":
      return "Flash Sale"
    case "deal":
      return "Limited Time Offer"
    case "savings":
      return "Unbeatable Value"
    default:
      return "Current Price"
  }
}

function buildPricingData(
  row: DbPricingFields | null | undefined,
  pricing: DbPricingFields | undefined,
): DbPricingFields | undefined {
  if (row) {
    const res: DbPricingFields = {
      sale_price: row.sale_price,
    }
    if (row.list_price !== undefined) res.list_price = row.list_price
    if (row.msrp !== undefined) res.msrp = row.msrp
    if (row.primary_badge_type !== undefined)
      res.primary_badge_type = row.primary_badge_type
    if (row.primary_badge_pct !== undefined)
      res.primary_badge_pct = row.primary_badge_pct
    return res
  }
  return pricing
}

// --- Main Component ---

export function PriceDisplay({
  variant,
  row,
  pricing,
  isPreorder = false,
  deposit,
  className = "",
}: PriceDisplayProps) {
  const pricingData = buildPricingData(row, pricing)

  if (!pricingData) return null

  if (variant === "detail") {
    return (
      <DetailVariant
        pricing={pricingData}
        isPreorder={isPreorder}
        deposit={deposit}
        className={className}
      />
    )
  }
  return <CardVariant pricing={pricingData} className={className} />
}

// --- Variants ---

function CardVariant({
  pricing,
  className = "",
}: {
  pricing: DbPricingFields
  className?: string
}) {
  const ui = getDisplayPricing(pricing)
  const styles = getSemanticStyles(ui.badgeType)
  const showBadge = ui.badgeText && ui.badgeType !== "flash_sale"

  if (!ui.badgeText) {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className='text-lg font-extrabold tracking-tight text-foreground font-mono'>
          {formatPrice(ui.displayPrice)}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className='flex items-center gap-2'>
        <span
          className={`text-lg font-extrabold tracking-tight font-mono ${styles.text}`}
        >
          {formatPrice(ui.displayPrice)}
        </span>
        {showBadge && (
          <span
            className={`flex h-5 items-center rounded px-1.5 text-[10px] font-bold ${styles.text} ${styles.bg}`}
          >
            {ui.badgeText}
          </span>
        )}
      </div>
      <span className='text-xs font-medium text-muted-foreground line-through decoration-muted-foreground/50 font-mono'>
        {ui.strikethroughPrice ? formatPrice(ui.strikethroughPrice) : ""}
      </span>
    </div>
  )
}

function DetailVariant({
  pricing,
  isPreorder,
  deposit,
  className = "",
}: {
  pricing: DbPricingFields
  isPreorder?: boolean
  deposit?: number | null | undefined
  className?: string
}) {
  const ui = getDisplayPricing(pricing)
  const styles = getSemanticStyles(ui.badgeType)
  const label = getDetailLabel(ui.badgeType)

  // Savings vs new are DB-computed (get_pdp_data emits savings_amount /
  // savings_pct). Rendered verbatim — no client-side price math (Law 1).
  const savingsAmount = pricing.savings_amount ?? 0
  const savingsPct = pricing.savings_pct ?? 0

  return (
    <div className={`rounded-2xl glass p-5 ${className}`}>
      <div className='flex flex-col gap-1'>
        <span className='text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5'>
          {ui.badgeType === "flash_sale" && (
            <IconFlame
              className='h-4 w-4 text-destructive shrink-0'
              aria-hidden='true'
            />
          )}
          {label}
        </span>

        <div className='flex items-end gap-3'>
          <span
            className={`text-4xl font-extrabold tracking-tight font-mono ${styles.text}`}
          >
            {formatPrice(ui.displayPrice)}
          </span>

          {ui.badgeText && (
            <div className='flex flex-col pb-1'>
              <span className='text-sm font-medium text-muted-foreground line-through decoration-muted-foreground/50 font-mono'>
                {ui.strikethroughPrice
                  ? formatPrice(ui.strikethroughPrice)
                  : ""}
              </span>
              <span className={`text-sm font-bold ${styles.text}`}>
                {ui.badgeType === "savings"
                  ? `Save ${savingsPct.toString()}% with Pedie`
                  : ui.badgeText}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Savings-vs-new anchor (Back Market's top conversion lever) — the
          amount and % are DB-emitted; the UI only formats and renders them. */}
      {savingsAmount > 0 && (
        <Badge
          variant='success'
          size='lg'
          className='mt-4 self-start rounded-full px-3 font-bold'
        >
          Save {formatPrice(savingsAmount)}
          {savingsPct > 0 ? ` · ${savingsPct.toString()}% off` : ""} vs new
        </Badge>
      )}

      {isPreorder && deposit != null && deposit > 0 && (
        <div className='mt-5 flex items-start gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4'>
          <div className='flex flex-col gap-1'>
            <p className='text-sm text-foreground'>
              <span className='font-bold'>Preorder Deposit:</span>{" "}
              <span className='text-lg font-extrabold tracking-tight text-primary font-mono'>
                {formatPrice(deposit)}
              </span>
            </p>
            <p className='text-xs font-medium text-muted-foreground'>
              Pay the remaining balance upon delivery
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
