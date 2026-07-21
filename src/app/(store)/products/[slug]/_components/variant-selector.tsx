"use client"

import { Radio } from "@/app/(store)/_components/radio"
import { Swatch } from "@/app/(store)/_components/swatch"
import { Badge } from "@components/ui/badge"
import { formatPrice } from "@/lib/format"
import {
  activeOfferAirlockSchema,
  siblingVariantAirlockSchema,
} from "@schemas/offers"
import React, { useCallback, useMemo } from "react"
import { z } from "zod"

type VariantSelectorProps = {
  siblings: z.infer<typeof siblingVariantAirlockSchema>[]
  currentSlug: string
  offers: z.infer<typeof activeOfferAirlockSchema>[]
  selectedOffer: z.infer<typeof activeOfferAirlockSchema> | undefined
  onSelectOffer: (offer: z.infer<typeof activeOfferAirlockSchema>) => void
  disabled?: boolean
}

export default function VariantSelector({
  siblings,
  currentSlug,
  offers,
  selectedOffer,
  onSelectOffer,
  disabled = false,
}: VariantSelectorProps) {
  const siblingBySelectedOffer = selectedOffer
    ? siblings.find(s => s.product_id === selectedOffer.product_id)
    : undefined
  const siblingBySlug = siblings.find(s => s.slug === currentSlug)
  const currentSibling = siblingBySelectedOffer ?? siblingBySlug ?? siblings[0]

  const variantOffers = useMemo(() => {
    if (!currentSibling) return []
    return offers.filter(o => o.product_id === currentSibling.product_id)
  }, [offers, currentSibling])

  const storages = [
    ...new Set(siblings.map(s => s.storage).filter(Boolean)),
  ] as string[]
  const colors = [
    ...new Set(siblings.map(s => s.color).filter(Boolean)),
  ] as string[]

  // Find the best matching offer for the given axes. If the exact triple
  // (storage + color + condition) has no offer, relax the condition and pick
  // the cheapest offer at that storage + color pair. This prevents "freezing"
  // where switching storage/color with a pinned condition silently no-ops.
  const findMatchingOffer = useCallback(
    (storage?: string, color?: string, condition?: string) => {
      const byPair = offers
        .filter(o => !storage || o.storage === storage)
        .filter(o => !color || o.color === color)

      // Try exact triple first (preserves the user's current condition).
      if (condition) {
        const exact = byPair.filter(o => o.condition === condition)
        if (exact.length > 0) {
          return exact.sort((a, b) => a.price - b.price)[0]
        }
      }

      // Fallback: any condition at this storage + color (cheapest).
      return byPair.sort((a, b) => a.price - b.price)[0]
    },
    [offers],
  )

  const handleSelectStorage = useCallback(
    (storage: string) => {
      if (disabled) return
      const match = findMatchingOffer(
        storage,
        currentSibling?.color,
        selectedOffer?.condition,
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, findMatchingOffer, onSelectOffer],
  )

  const handleSelectColor = useCallback(
    (color: string) => {
      if (disabled) return
      const match = findMatchingOffer(
        currentSibling?.storage,
        color,
        selectedOffer?.condition,
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, findMatchingOffer, onSelectOffer],
  )

  const uniqueConditions = useMemo(() => {
    const conditionsMap = new Map<string, (typeof offers)[number]>()
    const sortedOffers = [...variantOffers].sort((a, b) => a.price - b.price)
    for (const offer of sortedOffers) {
      if (!conditionsMap.has(offer.condition)) {
        conditionsMap.set(offer.condition, offer)
      }
    }
    return [...conditionsMap.values()]
  }, [variantOffers])

  const handleSelectCondition = useCallback(
    (selectedCondOffer: (typeof offers)[number]) => {
      const matching = variantOffers
        .filter(o => o.condition === selectedCondOffer.condition)
        .sort((a, b) => a.price - b.price)

      if (matching[0]) {
        onSelectOffer(matching[0])
      }
    },
    [variantOffers, onSelectOffer],
  )

  const matchingOffersForCondition = useMemo(() => {
    if (!selectedOffer) return []
    return variantOffers
      .filter(o => o.condition === selectedOffer.condition)
      .sort((a, b) => a.price - b.price)
  }, [variantOffers, selectedOffer])

  const handleStackOfferClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const sku = e.currentTarget.getAttribute("data-sku")
      const match = offers.find(o => o.sku === sku)
      if (match && !disabled) {
        onSelectOffer(match)
      }
    },
    [disabled, offers, onSelectOffer],
  )

  return (
    <div className='flex flex-col gap-8'>
      {storages.length > 1 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Storage
            </span>
            <span className='text-sm font-medium text-ink-muted'>
              {currentSibling?.storage}
            </span>
          </legend>
          <div className='flex flex-wrap gap-2.5'>
            {storages.map(storage => {
              const isSelected = currentSibling?.storage === storage
              return (
                <StorageButton
                  key={storage}
                  storage={storage}
                  isSelected={isSelected}
                  disabled={disabled}
                  onChange={handleSelectStorage}
                />
              )
            })}
          </div>
        </fieldset>
      )}

      {colors.length > 1 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Color
            </span>
            <span className='text-sm font-medium text-ink-muted'>
              {currentSibling?.color}
            </span>
          </legend>
          <div className='flex flex-wrap gap-3'>
            {colors.map(color => {
              const isSelected = currentSibling?.color === color
              const matchingSibling = siblings.find(s => s.color === color)
              const hex = matchingSibling?.color_hex ?? "#cccccc"
              const isLight = matchingSibling?.color_is_light ?? false

              return (
                <ColorSwatch
                  key={color}
                  color={color}
                  isSelected={isSelected}
                  hex={hex}
                  isLight={isLight}
                  disabled={disabled}
                  onChange={handleSelectColor}
                />
              )
            })}
          </div>
        </fieldset>
      )}

      {offers.length > 0 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Condition
            </span>
            <span className='text-sm font-medium text-ink-muted capitalize'>
              {selectedOffer?.condition.replace(/_/g, " ")}
            </span>
          </legend>
          <div className='flex flex-wrap gap-2.5'>
            {uniqueConditions.map(offer => {
              const isSelected = selectedOffer?.condition === offer.condition
              return (
                <ConditionButton
                  key={offer.condition}
                  offer={offer}
                  isSelected={isSelected}
                  disabled={disabled}
                  onChange={handleSelectCondition}
                />
              )
            })}
          </div>
        </fieldset>
      )}

      {matchingOffersForCondition.length > 1 && (
        <div className='flex flex-col gap-3 mt-4 pt-4 border-t border-border/30'>
          <div className='flex flex-col gap-1'>
            <h4 className='text-sm font-bold text-ink uppercase tracking-wider'>
              Available {selectedOffer?.condition.replace(/_/g, " ")} Devices
            </h4>
            <p className='text-xs text-ink-muted'>
              Why different prices? Each device is unique.
            </p>
          </div>
          <div className='flex flex-col gap-2.5'>
            {matchingOffersForCondition.map((offer, idx) => {
              const isStackSelected = selectedOffer?.sku === offer.sku
              const isCheapest = idx === 0
              const discountText = offer.discount_badge
              const cosmetic = offer.metadata?.cosmetic_notes
              const battery = offer.battery_health
              const includesStr = offer.includes.join(", ")

              return (
                <button
                  key={offer.sku}
                  type='button'
                  data-sku={offer.sku}
                  onClick={handleStackOfferClick}
                  className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all duration-200 active:scale-[0.99] ${
                    isStackSelected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border bg-surface-variant/30 hover:border-ink/30 hover:bg-surface"
                  }`}
                >
                  <div className='flex items-center justify-between w-full'>
                    <span className='font-mono font-black text-ink'>
                      {formatPrice(offer.price)}
                    </span>
                    {isCheapest && (
                      <span className='text-[10px] font-bold text-success bg-success-bg px-2 py-0.5 rounded-full uppercase tracking-wider'>
                        Best Price
                      </span>
                    )}
                    {!isCheapest && discountText && (
                      <Badge
                        variant='discount'
                        size='sm'
                        className='font-bold uppercase tracking-wider'
                      >
                        {discountText}
                      </Badge>
                    )}
                  </div>

                  <div className='mt-2 flex flex-wrap gap-2 text-xs font-semibold text-ink-muted'>
                    {battery && <span>Battery: {battery}%</span>}
                    {battery && cosmetic && <span>|</span>}
                    {cosmetic && (
                      <span className='truncate max-w-[200px]'>{cosmetic}</span>
                    )}
                  </div>

                  {includesStr && (
                    <span className='text-[11px] text-ink-muted mt-1 leading-none'>
                      Includes: {includesStr}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

type StorageButtonProps = {
  storage: string
  isSelected: boolean
  disabled: boolean
  onChange: (storage: string) => void
}

function StorageButton({
  storage,
  isSelected,
  disabled,
  onChange,
}: StorageButtonProps) {
  const handleChange = useCallback(() => {
    onChange(storage)
  }, [onChange, storage])
  return (
    <Radio
      name='storage'
      value={storage}
      checked={isSelected}
      onChange={handleChange}
      disabled={disabled}
      containerClassName={`cursor-pointer ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <div
        className={`flex h-11 items-center justify-center px-5 rounded-2xl text-sm transition-all duration-200 active:scale-95 ${
          isSelected
            ? "border-2 border-primary bg-primary/5 text-primary font-bold shadow-sm"
            : "border-2 border-border bg-surface-variant/30 text-ink font-semibold hover:border-ink/30 hover:bg-surface"
        }`}
      >
        {storage}
      </div>
    </Radio>
  )
}

type ColorSwatchProps = {
  color: string
  isSelected: boolean
  hex: string
  isLight: boolean
  disabled: boolean
  onChange: (color: string) => void
}

function ColorSwatch({
  color,
  isSelected,
  hex,
  isLight,
  disabled,
  onChange,
}: ColorSwatchProps) {
  const handleChange = useCallback(() => {
    onChange(color)
  }, [onChange, color])
  return (
    <Swatch
      name='color'
      value={color}
      hex={hex}
      isLight={isLight}
      checked={isSelected}
      onChange={handleChange}
      disabled={disabled}
      aria-label={`Select color ${color}`}
    />
  )
}

type ConditionButtonProps = {
  offer: z.infer<typeof activeOfferAirlockSchema>
  isSelected: boolean
  disabled: boolean
  onChange: (offer: z.infer<typeof activeOfferAirlockSchema>) => void
}

function ConditionButton({
  offer,
  isSelected,
  disabled,
  onChange,
}: ConditionButtonProps) {
  const handleChange = useCallback(() => {
    onChange(offer)
  }, [onChange, offer])
  return (
    <Radio
      name='condition'
      value={offer.condition}
      checked={isSelected}
      onChange={handleChange}
      disabled={disabled}
      containerClassName={`cursor-pointer ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <div
        className={`flex flex-col items-start justify-center px-4 py-2 rounded-2xl transition-all duration-200 ease-out active:scale-95 ${
          isSelected
            ? "border-2 border-primary bg-primary/5 shadow-sm"
            : "border-2 border-border bg-surface-variant/30 hover:border-ink/30 hover:bg-surface"
        }`}
      >
        <span
          className={`text-sm capitalize ${isSelected ? "font-bold text-primary" : "font-semibold text-ink"}`}
        >
          {offer.condition.replace(/_/g, " ")}
        </span>
        <span
          className={`text-[11px] font-mono tracking-tight leading-none mt-0.5 ${isSelected ? "text-primary" : "text-ink-muted"}`}
        >
          {formatPrice(offer.price)}
        </span>
      </div>
    </Radio>
  )
}
