"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "motion/react"
import {
  IconChevronLeft,
  IconChevronRight,
  IconLoader2,
  IconPhoto,
  IconPlus,
  IconX,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { ConditionBadge } from "./condition-badge"
import { formatPrice } from "@lib/format"
import {
  useSwipeCycler,
  swipeVariants,
  SWIPE_TRANSITION,
} from "@/hooks/useSwipeCycler"
import { addOrderItem, getBagItemSiblings } from "@lib/actions/orders"
import { useToastStore } from "@/store/toastStore"
import type { BagItemSibling } from "@schemas/offers"
import type { PanInfo } from "motion/react"

const DRAG_CONSTRAINTS = { left: 0, right: 0 } as const

type SiblingCardProps = {
  current: BagItemSibling
  productName: string
  direction: number
  handleDragEnd: (
    event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => void
}

type SiblingPickerProps = {
  anchorOrderItemId: string
  productName: string
  onClose: () => void
  onAdded: () => void
}

function SiblingCard({
  current,
  productName,
  direction,
  handleDragEnd,
}: SiblingCardProps) {
  return (
    <AnimatePresence mode='wait' custom={direction} initial={false}>
      <motion.div
        key={current.offer_id}
        custom={direction}
        variants={swipeVariants}
        initial='enter'
        animate='center'
        exit='exit'
        transition={SWIPE_TRANSITION}
        drag='x'
        dragConstraints={DRAG_CONSTRAINTS}
        dragElastic={0.2}
        onDragEnd={handleDragEnd}
        className='flex cursor-grab items-center gap-3 rounded-2xl border border-border bg-card p-3 active:cursor-grabbing'
      >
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
              <span className='flex h-5 items-center rounded-full border border-border bg-muted px-2 text-[10px] font-medium text-muted-foreground'>
                {[current.storage, current.color].filter(Boolean).join(" • ")}
              </span>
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
      </motion.div>
    </AnimatePresence>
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
  const { index, direction, next, prev, handleDragEnd } = useSwipeCycler(
    siblings.length,
  )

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

  const current = siblings[index]

  const handleAdd = useCallback(() => {
    if (!current) return
    startAdding(async () => {
      const res = await addOrderItem(current.offer_id)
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
  }, [current, productName, addToast, onAdded])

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

      {status === "ready" && current && (
        <>
          <div className='relative flex items-center gap-1'>
            {siblings.length > 1 && (
              <Button
                variant='ghost'
                size='icon'
                onClick={prev}
                aria-label='Previous unit'
                className='h-8 w-8 shrink-0 rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground'
              >
                <IconChevronLeft className='size-4' />
              </Button>
            )}

            <div className='relative flex-1 overflow-hidden'>
              <SiblingCard
                current={current}
                productName={productName}
                direction={direction}
                handleDragEnd={handleDragEnd}
              />
            </div>

            {siblings.length > 1 && (
              <Button
                variant='ghost'
                size='icon'
                onClick={next}
                aria-label='Next unit'
                className='h-8 w-8 shrink-0 rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground'
              >
                <IconChevronRight className='size-4' />
              </Button>
            )}
          </div>

          {siblings.length > 1 && (
            <div className='mt-2 flex items-center justify-center gap-1.5'>
              {siblings.map((s, i) => (
                <span
                  key={s.offer_id}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-4 bg-primary" : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </div>
          )}

          <div className='mt-3 flex items-center gap-2'>
            <Button
              variant='ghost'
              size='sm'
              onClick={onClose}
              className='flex-1'
            >
              Cancel
            </Button>
            <Button
              variant='default'
              size='sm'
              onClick={handleAdd}
              disabled={isAdding}
              loading={isAdding}
              className='flex-[2] gap-1'
            >
              <IconPlus className='size-4' />
              Add this unit
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
