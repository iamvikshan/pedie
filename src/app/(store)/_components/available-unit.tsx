"use client"

import Image from "next/image"
import { IconPhoto, IconPlus } from "@tabler/icons-react"
import { useCallback } from "react"
import { Badge } from "@components/ui/badge"
import { Button } from "@components/ui/button"
import { formatPrice } from "@lib/format"
import type { OfferSibling } from "@schemas/offers"
import { ConditionBadge } from "./condition-badge"

type AvailableUnitProps = {
  unit: OfferSibling
  productName: string
  onAdd: (offerId: string) => void
  isAdding: boolean
}

/**
 * A unit the shopper could add, in the same track as the ones they own.
 *
 * IT KEEPS THE BAG ROW'S RHYTHM — image, details, price-and-action — so the
 * track has one height and nothing below it moves when the shopper crosses the
 * seam. Everything else about it differs: a dashed outline instead of a filled
 * surface, a price that is an asking price rather than a line total, and a
 * labelled outlined control where the bag row keeps a bare icon.
 *
 * That difference is the safety mechanism, not decoration. This card sits one
 * swipe from a card whose control removes an item; remove is recoverable and
 * add costs money, so two controls that near each other must not resemble one
 * another. A swapped icon in the same slot is exactly what a thumb travelling
 * on muscle memory cannot see, which is why the whole card changes instead.
 */
export function AvailableUnit({
  unit,
  productName,
  onAdd,
  isAdding,
}: AvailableUnitProps) {
  const handleAdd = useCallback(() => {
    onAdd(unit.offer_id)
  }, [onAdd, unit.offer_id])

  return (
    <div className='flex items-center gap-4 rounded-3xl border-2 border-dashed border-primary/45 bg-primary/[0.03] p-3'>
      <div className='relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-muted/60 p-2'>
        {unit.images[0] ? (
          <Image
            src={unit.images[0]}
            alt={productName}
            fill
            className='object-cover'
            sizes='72px'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-muted-foreground/50'>
            <IconPhoto className='size-6' aria-hidden='true' />
          </div>
        )}
      </div>

      <div className='flex min-w-0 flex-1 flex-col justify-center gap-1.5'>
        <h3 className='line-clamp-1 text-sm font-bold text-foreground'>
          {productName}
        </h3>

        <div className='flex flex-wrap items-center gap-1.5'>
          <ConditionBadge condition={unit.condition} variant='circle' />
          {(unit.storage ?? unit.color) && (
            <Badge variant='outline' size='sm' className='rounded-full'>
              {[unit.storage, unit.color].filter(Boolean).join(" • ")}
            </Badge>
          )}
        </div>
      </div>

      <div className='flex shrink-0 flex-col items-end gap-2 pr-1'>
        {/* An asking price, so it does not read as a line total already in the
            bag: lighter weight than the owned row's, and tinted. */}
        <span className='font-mono text-sm font-bold leading-none text-primary'>
          {formatPrice(unit.sale_price)}
        </span>

        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={handleAdd}
          disabled={isAdding}
          loading={isAdding}
          aria-label={`Add this ${productName} to your bag for ${formatPrice(unit.sale_price)}`}
          className='h-7 gap-1 rounded-full border-primary/50 px-2.5 text-xs text-primary'
        >
          <IconPlus className='size-3.5' aria-hidden='true' />
          Add
        </Button>
      </div>
    </div>
  )
}
