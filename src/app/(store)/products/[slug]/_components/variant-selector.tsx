"use client"

import { Swatch } from "@/app/(store)/_components/swatch"
import { formatPrice } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { activeOfferSchema, siblingVariantSchema } from "@schemas/offers"
import React, { useCallback, useMemo } from "react"
import type { z } from "@schemas/supazod"
import { cn } from "@utils/cn"

type VariantSelectorProps = {
  siblings: z.infer<typeof siblingVariantSchema>[]
  currentSlug: string
  offers: z.infer<typeof activeOfferSchema>[]
  selectedOffer: z.infer<typeof activeOfferSchema> | undefined
  onSelectOffer: (offer: z.infer<typeof activeOfferSchema>) => void
  disabled?: boolean
}

// Best-to-worst quality tiers for the condition chip order. Matches the
// DESIGN.md condition palette (new = teal, premium = violet, excellent = green,
// good = sky, acceptable = amber, for_parts = slate). Grades not in this map
// sort to the end so unknown enum values remain visible.
const CONDITION_QUALITY_ORDER: Record<string, number> = {
  brand_new: 0,
  new: 0,
  like_new: 1,
  premium: 2,
  excellent: 3,
  very_good: 4,
  good: 5,
  acceptable: 6,
  for_parts: 7,
}

function useVariantSelection({
  siblings,
  currentSlug,
  offers,
  selectedOffer,
  onSelectOffer,
  disabled,
}: VariantSelectorProps) {
  const siblingBySelectedOffer = selectedOffer
    ? siblings.find(s => s.product_id === selectedOffer.product_id)
    : undefined
  const siblingBySlug = siblings.find(s => s.slug === currentSlug)
  const currentSibling = siblingBySelectedOffer ?? siblingBySlug ?? siblings[0]

  const uniqueConditions = useMemo(() => {
    const map = new Map<string, (typeof offers)[number]>()
    const cheapestFirst = [...offers].sort((a, b) => a.price - b.price)
    for (const offer of cheapestFirst) {
      if (!map.has(offer.condition)) {
        map.set(offer.condition, offer)
      }
    }
    return [...map.values()].sort(
      (a, b) =>
        (CONDITION_QUALITY_ORDER[a.condition] ?? 99) -
        (CONDITION_QUALITY_ORDER[b.condition] ?? 99),
    )
  }, [offers])

  const storages = useMemo(
    () =>
      [...new Set(siblings.map(s => s.storage).filter(Boolean))] as string[],
    [siblings],
  )

  const availableColors = useMemo(() => {
    const condition = selectedOffer?.condition
    const storage = currentSibling?.storage
    const colorSet = new Set<string>()
    for (const o of offers) {
      if (condition && o.condition !== condition) continue
      if (storage && o.storage !== storage) continue
      if (o.color) colorSet.add(o.color)
    }
    return [...colorSet]
  }, [offers, selectedOffer?.condition, currentSibling?.storage])

  const findMatchingOffer = useCallback(
    (condition?: string, storage?: string, color?: string) => {
      const byCondStorage = offers
        .filter(o => !condition || o.condition === condition)
        .filter(o => !storage || o.storage === storage)

      if (color) {
        const exact = byCondStorage.filter(o => o.color === color)
        if (exact.length > 0) {
          return exact.sort((a, b) => a.price - b.price)[0]
        }
      }

      return byCondStorage.sort((a, b) => a.price - b.price)[0]
    },
    [offers],
  )

  const handleSelectCondition = useCallback(
    (condOffer: (typeof offers)[number]) => {
      if (disabled) return
      const match = findMatchingOffer(
        condOffer.condition,
        currentSibling?.storage,
        currentSibling?.color,
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, findMatchingOffer, onSelectOffer],
  )

  const handleSelectStorage = useCallback(
    (storage: string) => {
      if (disabled) return
      const match = findMatchingOffer(
        selectedOffer?.condition,
        storage,
        currentSibling?.color,
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, findMatchingOffer, onSelectOffer],
  )

  const handleSelectColor = useCallback(
    (color: string) => {
      if (disabled) return
      const match = findMatchingOffer(
        selectedOffer?.condition,
        currentSibling?.storage,
        color,
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, findMatchingOffer, onSelectOffer],
  )

  const variantOffers = useMemo(() => {
    if (!currentSibling) return []
    return offers.filter(o => o.product_id === currentSibling.product_id)
  }, [offers, currentSibling])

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

  const handleConditionValueChange = useCallback(
    (val: unknown) => {
      if (typeof val === "string") {
        const match = uniqueConditions.find(o => o.condition === val)
        if (match) handleSelectCondition(match)
      }
    },
    [uniqueConditions, handleSelectCondition],
  )

  const handleStorageValueChange = useCallback(
    (val: unknown) => {
      if (typeof val === "string") handleSelectStorage(val)
    },
    [handleSelectStorage],
  )

  const handleColorValueChange = useCallback(
    (val: unknown) => {
      if (typeof val === "string") handleSelectColor(val)
    },
    [handleSelectColor],
  )

  return {
    currentSibling,
    uniqueConditions,
    storages,
    availableColors,
    matchingOffersForCondition,
    handleSelectCondition,
    handleSelectStorage,
    handleSelectColor,
    handleStackOfferClick,
    handleConditionValueChange,
    handleStorageValueChange,
    handleColorValueChange,
  }
}

export default function VariantSelector(props: VariantSelectorProps) {
  const { siblings, selectedOffer, disabled = false } = props
  const {
    currentSibling,
    uniqueConditions,
    storages,
    availableColors,
    matchingOffersForCondition,
    handleSelectCondition,
    handleSelectStorage,
    handleSelectColor,
    handleStackOfferClick,
    handleConditionValueChange,
    handleStorageValueChange,
    handleColorValueChange,
  } = useVariantSelection(props)

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className='flex flex-col gap-8'>
      {/* 1. Condition — persistent, always shows all grades */}
      {uniqueConditions.length > 0 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
              Condition
            </span>
            <span className='text-sm font-medium text-muted-foreground capitalize'>
              {selectedOffer?.condition.replace(/_/g, " ")}
            </span>
          </legend>
          <RadioGroup
            value={selectedOffer?.condition}
            onValueChange={handleConditionValueChange}
            className='flex flex-wrap gap-2.5'
          >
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
          </RadioGroup>
        </fieldset>
      )}

      {/* 2. Storage — persistent, always shows all options */}
      {storages.length > 1 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
              Storage
            </span>
            <span className='text-sm font-medium text-muted-foreground'>
              {currentSibling?.storage}
            </span>
          </legend>
          <RadioGroup
            value={currentSibling?.storage}
            onValueChange={handleStorageValueChange}
            className='flex flex-wrap gap-2.5'
          >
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
          </RadioGroup>
        </fieldset>
      )}

      {/* 3. Color — dependent: only shows colors available for the selected
             condition + storage. Unavailable colors are hidden entirely. */}
      {availableColors.length > 0 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
              Color
            </span>
            <span className='text-sm font-medium text-muted-foreground'>
              {currentSibling?.color}
            </span>
          </legend>
          <RadioGroup
            value={currentSibling?.color}
            onValueChange={handleColorValueChange}
            className='flex flex-wrap gap-3'
          >
            {availableColors.map(color => {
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
          </RadioGroup>
        </fieldset>
      )}

      {/* 4. Price stack — individual offers at the selected condition */}
      {matchingOffersForCondition.length > 1 && (
        <PriceStackList
          offers={matchingOffersForCondition}
          selectedSku={selectedOffer?.sku}
          condition={selectedOffer?.condition}
          onSelect={handleStackOfferClick}
        />
      )}
    </div>
  )
}

type PriceStackListProps = {
  offers: z.infer<typeof activeOfferSchema>[]
  selectedSku?: string | undefined
  condition?: string | undefined
  onSelect: (e: React.MouseEvent<HTMLButtonElement>) => void
}

function PriceStackList({
  offers,
  selectedSku,
  condition,
  onSelect,
}: PriceStackListProps) {
  return (
    <div className='flex flex-col gap-3 mt-4 pt-4 border-t border-border/30'>
      <div className='flex flex-col gap-1'>
        <h4 className='text-sm font-bold text-foreground uppercase tracking-wider'>
          Available {condition?.replace(/_/g, " ")} Devices
        </h4>
        <p className='text-xs text-muted-foreground'>
          Why different prices? Each device is unique.
        </p>
      </div>
      <div className='flex flex-col gap-2.5'>
        {offers.map((offer, idx) => {
          const isStackSelected = selectedSku === offer.sku
          const isCheapest = idx === 0
          const discountText = offer.discount_badge
          const cosmetic = offer.metadata?.cosmetic_notes
          const battery = offer.battery_health
          const includesStr = offer.includes.join(", ")

          return (
            <Button
              key={offer.sku}
              type='button'
              variant='ghost'
              data-sku={offer.sku}
              onClick={onSelect}
              className={`flex flex-col items-start justify-start text-left p-4 h-auto rounded-2xl border-2 transition-all duration-200 active:scale-[0.99] ${
                isStackSelected
                  ? "border-primary bg-primary/5 shadow-xs"
                  : "border-border bg-muted/30 hover:border-foreground/30 hover:bg-card"
              }`}
            >
              <div className='flex items-center justify-between w-full'>
                <span className='font-mono font-black text-foreground'>
                  {formatPrice(offer.price)}
                </span>
                {isCheapest && (
                  <span className='text-[10px] font-bold text-success bg-success/15 border border-success/30 px-2 py-0.5 rounded-full uppercase tracking-wider'>
                    Best Price
                  </span>
                )}
                {!isCheapest && discountText && (
                  <Badge
                    variant='destructive'
                    className='font-bold uppercase tracking-wider text-[10px]'
                  >
                    {discountText}
                  </Badge>
                )}
              </div>

              <div className='mt-2 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground'>
                {battery && <span>Battery: {battery}%</span>}
                {battery && cosmetic && <span>|</span>}
                {cosmetic && (
                  <span className='truncate max-w-[200px]'>{cosmetic}</span>
                )}
              </div>

              {includesStr && (
                <span className='text-[11px] text-muted-foreground mt-1 leading-none'>
                  Includes: {includesStr}
                </span>
              )}
            </Button>
          )
        })}
      </div>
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
  const handleClick = useCallback(() => {
    onChange(storage)
  }, [onChange, storage])

  return (
    <RadioGroupItem
      value={storage}
      data-checked={isSelected ? "" : undefined}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        "flex h-11 items-center justify-center px-5 rounded-2xl text-sm transition-all duration-200 active:scale-95 border-2",
        isSelected
          ? "border-primary bg-primary/5 text-primary font-bold shadow-xs"
          : "border-border bg-muted/30 text-foreground font-semibold hover:border-foreground/30 hover:bg-card",
      )}
    >
      {storage}
    </RadioGroupItem>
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
  offer: z.infer<typeof activeOfferSchema>
  isSelected: boolean
  disabled: boolean
  onChange: (offer: z.infer<typeof activeOfferSchema>) => void
}

function ConditionButton({
  offer,
  isSelected,
  disabled,
  onChange,
}: ConditionButtonProps) {
  const handleClick = useCallback(() => {
    onChange(offer)
  }, [onChange, offer])

  return (
    <RadioGroupItem
      value={offer.condition}
      data-checked={isSelected ? "" : undefined}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        "flex flex-col items-start justify-center px-4 py-2 rounded-2xl transition-all duration-200 ease-out active:scale-95 border-2",
        isSelected
          ? "border-primary bg-primary/5 shadow-xs"
          : "border-border bg-muted/30 hover:border-foreground/30 hover:bg-card",
      )}
    >
      <span
        className={cn(
          "text-sm capitalize",
          isSelected
            ? "font-bold text-primary"
            : "font-semibold text-foreground",
        )}
      >
        {offer.condition.replace(/_/g, " ")}
      </span>
      <span
        className={cn(
          "text-[11px] font-mono tracking-tight leading-none mt-0.5",
          isSelected ? "text-primary" : "text-muted-foreground",
        )}
      >
        from {formatPrice(offer.price)}
      </span>
    </RadioGroupItem>
  )
}
