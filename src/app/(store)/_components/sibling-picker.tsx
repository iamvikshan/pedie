"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "motion/react"
import {
  TbChevronLeft,
  TbChevronRight,
  TbLoader2,
  TbPhoto,
  TbPlus,
  TbX,
} from "react-icons/tb"
import { Button } from "@components/ui/button"
import { ConditionBadge } from "@/app/(store)/_components/condition-badge"
import { formatPrice } from "@/lib/format"
import {
  useSwipeCycler,
  swipeVariants,
  SWIPE_TRANSITION,
} from "@/hooks/useSwipeCycler"
import { addOrderItem, getBagItemSiblings } from "@lib/actions/orders"
import { useToastStore } from "@/store/toastStore"
import type { BagItemSibling } from "@schemas/offers"

type SiblingPickerProps = {
  anchorOrderItemId: string
  productName: string
  onClose: () => void
  onAdded: () => void
}

/**
 * In-card "add a similar unit" picker. Fetches DB-ranked sibling units for the
 * anchor line (same variant first, then same product), lets the shopper cycle
 * candidates by swipe or chevrons, and adds the chosen one to its bag. Every
 * displayed value is DB-emitted — the picker never computes price or match.
 */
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
    let active = true
    void (async () => {
      const res = await getBagItemSiblings(anchorOrderItemId)
      if (!active) return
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
      active = false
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
        <span className='text-[11px] font-bold uppercase tracking-wider text-ink-muted'>
          Add a similar unit
        </span>
        <button
          type='button'
          onClick={onClose}
          aria-label='Cancel adding a unit'
          className='flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink'
        >
          <TbX className='h-3.5 w-3.5' />
        </button>
      </div>

      {status === "loading" && (
        <div className='flex h-28 items-center justify-center text-ink-muted'>
          <TbLoader2 className='h-5 w-5 animate-spin' />
        </div>
      )}

      {status === "error" && (
        <p className='px-1 py-6 text-center text-sm text-ink-muted'>
          Couldn&apos;t load similar units. Please try again.
        </p>
      )}

      {status === "empty" && (
        <p className='px-1 py-6 text-center text-sm text-ink-muted'>
          No other units of this product are available right now.
        </p>
      )}

      {status === "ready" && current && (
        <>
          <div className='relative flex items-center gap-1'>
            {siblings.length > 1 && (
              <button
                type='button'
                onClick={prev}
                aria-label='Previous unit'
                className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/50 bg-surface text-ink-muted transition-colors hover:text-ink'
              >
                <TbChevronLeft className='h-4 w-4' />
              </button>
            )}

            <div className='relative flex-1 overflow-hidden'>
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
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={handleDragEnd}
                  className='flex cursor-grab items-center gap-3 rounded-2xl border border-border/50 bg-surface p-3 active:cursor-grabbing'
                >
                  <div className='relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-variant/50 p-1.5'>
                    {current.images?.[0] ? (
                      <Image
                        src={current.images[0]}
                        alt={productName}
                        fill
                        className='object-contain p-1 mix-blend-multiply dark:mix-blend-normal'
                        sizes='64px'
                      />
                    ) : (
                      <div className='flex h-full w-full items-center justify-center text-ink-muted/50'>
                        <TbPhoto className='h-5 w-5' />
                      </div>
                    )}
                  </div>

                  <div className='flex min-w-0 flex-1 flex-col gap-1'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      {current.condition && (
                        <ConditionBadge
                          condition={current.condition}
                          variant='circle'
                        />
                      )}
                      {(current.storage ?? current.color) && (
                        <span className='flex h-5 items-center rounded-full border border-border/50 bg-surface-variant px-2 text-[10px] font-medium text-ink-muted'>
                          {[current.storage, current.color]
                            .filter(Boolean)
                            .join(" • ")}
                        </span>
                      )}
                    </div>
                    <div className='flex items-baseline gap-2'>
                      <span className='font-mono text-sm font-extrabold text-ink'>
                        {formatPrice(current.price)}
                      </span>
                      {current.deposit != null && current.deposit > 0 && (
                        <span className='text-[10px] font-semibold text-primary'>
                          {formatPrice(current.deposit)} deposit
                        </span>
                      )}
                    </div>
                    {current.battery_health != null && (
                      <span className='text-[10px] font-medium text-ink-muted'>
                        Battery {current.battery_health}%
                      </span>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {siblings.length > 1 && (
              <button
                type='button'
                onClick={next}
                aria-label='Next unit'
                className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/50 bg-surface text-ink-muted transition-colors hover:text-ink'
              >
                <TbChevronRight className='h-4 w-4' />
              </button>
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
              variant='checkout'
              size='sm'
              onClick={handleAdd}
              disabled={isAdding}
              leadingIcon={
                isAdding ? (
                  <TbLoader2 className='h-4 w-4 animate-spin' />
                ) : (
                  <TbPlus className='h-4 w-4' />
                )
              }
              className='flex-[2]'
            >
              Add this unit
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
