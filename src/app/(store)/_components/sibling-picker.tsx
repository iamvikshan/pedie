"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Image from "next/image"
import { IconLoader2, IconPhoto, IconPlus, IconX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { ConditionBadge } from "./condition-badge"
import { formatPrice } from "@lib/format"
import {
  Carousel,
  CarouselItem,
  CarouselNext,
  CarouselPrev,
  CarouselStatus,
  CarouselTrack,
  useCarousel,
} from "@components/particles/carousel"
import { CarouselIndicator } from "@components/particles/carousel-indicator"
import { addOrderItem, getBagItemSiblings } from "@lib/actions/orders"
import { useToastStore } from "@/store/toastStore"
import type { BagItemSibling } from "@schemas/offers"
import { Badge } from "@components/ui/badge"

type SiblingCardProps = {
  current: BagItemSibling
  productName: string
}

type SiblingPickerProps = {
  anchorOrderItemId: string
  productName: string
  onClose: () => void
  onAdded: () => void
}

/**
 * One unit. It used to own its own `AnimatePresence` swap, a `motion` drag with
 * hand-tuned elastic, and a `useSwipeCycler` hook to turn drag distance into an
 * index. The track is scroll-snap now, so the swipe is the platform's and this
 * is just a card.
 */
function SiblingCard({ current, productName }: SiblingCardProps) {
  return (
    <div className='flex items-center gap-3 rounded-2xl border border-border bg-card p-3'>
      <div className='relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted p-1.5'>
        {current.images[0] ? (
          <Image
            src={current.images[0]}
            alt={productName}
            fill
            className='object-contain p-1 mix-blend-multiply dark:mix-blend-normal'
            sizes='64px'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-muted-foreground/50'>
            <IconPhoto className='size-5' />
          </div>
        )}
      </div>

      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex flex-wrap items-center gap-1.5'>
          <ConditionBadge condition={current.condition} variant='circle' />
          {(current.storage ?? current.color) && (
            <Badge variant='outline' size='sm' className='rounded-full'>
              {[current.storage, current.color].filter(Boolean).join(" • ")}
            </Badge>
          )}
        </div>
        <div className='flex items-baseline gap-2'>
          <span className='font-mono text-sm font-extrabold text-foreground'>
            {formatPrice(current.price)}
          </span>
          {current.deposit != null && current.deposit > 0 && (
            <span className='text-[10px] font-semibold text-primary font-mono'>
              {formatPrice(current.deposit)} deposit
            </span>
          )}
        </div>
        {current.battery_health != null && (
          <span className='text-[10px] font-medium text-muted-foreground'>
            Battery {current.battery_health}%
          </span>
        )}
      </div>
    </div>
  )
}

export function SiblingPicker({
  anchorOrderItemId,
  productName,
  onClose,
  onAdded,
}: SiblingPickerProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">(
    "loading",
  )
  const [siblings, setSiblings] = useState<BagItemSibling[]>([])
  const [isAdding, startAdding] = useTransition()
  const addToast = useToastStore(s => s.addToast)

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      const res = await getBagItemSiblings(anchorOrderItemId)
      if (controller.signal.aborted) return
      if (!res.success) {
        setStatus("error")
        return
      }
      if (res.siblings.length === 0) {
        setStatus("empty")
        return
      }
      setSiblings(res.siblings)
      setStatus("ready")
    })()
    return () => {
      controller.abort()
    }
  }, [anchorOrderItemId])

  const handleAdd = useCallback(
    (offerId: string) => {
      startAdding(async () => {
        const res = await addOrderItem(offerId)
        if (res.success) {
          addToast({
            title: "Unit added",
            description: `Another ${productName} was added to your bag.`,
            type: "success",
          })
          onAdded()
        } else {
          addToast({
            title: "Couldn't add unit",
            description: res.error || "An unexpected error occurred.",
            type: "error",
          })
        }
      })
    },
    [productName, addToast, onAdded],
  )

  return (
    <div className='rounded-3xl border border-primary/20 bg-primary/[0.03] p-3 animate-fadeIn'>
      <div className='mb-2 flex items-center justify-between px-1'>
        <span className='text-[11px] font-bold uppercase tracking-wider text-muted-foreground'>
          Add a similar unit
        </span>
        <Button
          variant='ghost'
          size='icon'
          onClick={onClose}
          aria-label='Cancel adding a unit'
          className='h-6 w-6 rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
        >
          <IconX className='size-3.5' />
        </Button>
      </div>

      {status === "loading" && (
        <div className='flex h-28 items-center justify-center text-muted-foreground'>
          <IconLoader2 className='size-5 animate-spin' />
        </div>
      )}

      {status === "error" && (
        <p className='px-1 py-6 text-center text-sm text-muted-foreground'>
          Couldn&apos;t load similar units. Please try again.
        </p>
      )}

      {status === "empty" && (
        <p className='px-1 py-6 text-center text-sm text-muted-foreground'>
          No other units of this product are available right now.
        </p>
      )}

      {status === "ready" && siblings.length > 0 && (
        <Carousel count={siblings.length} label='Other units of this product'>
          {/* Buttons B, flanking and NON-overlay: overlaid arrows would sit on
              top of the card's own content in a container this narrow. */}
          <div className='relative flex items-center gap-1'>
            <CarouselPrev variant='ghost' size='icon-sm' />
            <CarouselTrack className='flex-1'>
              {siblings.map(sibling => (
                <CarouselItem key={sibling.offer_id} className='w-full'>
                  <SiblingCard current={sibling} productName={productName} />
                </CarouselItem>
              ))}
            </CarouselTrack>
            <CarouselNext variant='ghost' size='icon-sm' />
          </div>

          <SiblingActions
            siblings={siblings}
            onClose={onClose}
            onAdd={handleAdd}
            isAdding={isAdding}
          />
        </Carousel>
      )}
    </div>
  )
}

/**
 * The indicator and the add/cancel pair.
 *
 * Inside the provider on purpose: "Add this unit" must act on whichever unit is
 * VISIBLE, and after the move to a scroll-snap track that is whatever the track
 * scrolled to — including by swipe, which no longer routes through a handler
 * this component could observe.
 */
function SiblingActions({
  siblings,
  onClose,
  onAdd,
  isAdding,
}: {
  siblings: BagItemSibling[]
  onClose: () => void
  onAdd: (offerId: string) => void
  isAdding: boolean
}) {
  const { index, goTo } = useCarousel()
  const visible = siblings[index]

  const handleAdd = useCallback(() => {
    if (visible) onAdd(visible.offer_id)
  }, [visible, onAdd])

  return (
    <>
      <CarouselIndicator
        count={siblings.length}
        activeIndex={index}
        onSelect={goTo}
        label='Available units'
        className='mt-2 justify-center'
      />
      <CarouselStatus />

      <div className='mt-3 flex items-center gap-2'>
        <Button variant='ghost' size='sm' onClick={onClose} className='flex-1'>
          Cancel
        </Button>
        <Button
          variant='default'
          size='sm'
          onClick={handleAdd}
          disabled={isAdding || !visible}
          loading={isAdding}
          className='flex-[2] gap-1'
        >
          <IconPlus className='size-4' />
          Add this unit
        </Button>
      </div>
    </>
  )
}
