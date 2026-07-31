"use client"

import { Swatch } from "@/app/(store)/_components/swatch"
import { formatPrice } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Radio, RadioGroup } from "@/components/ui/radio-group"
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

  const handleStackOfferValueChange = useCallback(
    (val: unknown) => {
      if (typeof val !== "string") return
      const match = offers.find(o => o.sku === val)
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
    handleStackOfferValueChange,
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
    handleStackOfferValueChange,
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
            className='flex flex-row flex-wrap gap-2.5'
          >
            {uniqueConditions.map(offer => {
              return (
                <ConditionButton
                  key={offer.condition}
                  offer={offer}
                  disabled={disabled}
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
            className='flex flex-row flex-wrap gap-2.5'
          >
            {storages.map(storage => {
              return (
                <StorageButton
                  key={storage}
                  storage={storage}
                  disabled={disabled}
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
            className='flex flex-row flex-wrap gap-3'
          >
            {availableColors.map(color => {
              const matchingSibling = siblings.find(s => s.color === color)
              const hex = matchingSibling?.color_hex ?? "#cccccc"
              const isLight = matchingSibling?.color_is_light ?? false

              return (
                <ColorSwatch
                  key={color}
                  color={color}
                  hex={hex}
                  isLight={isLight}
                  disabled={disabled}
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
          disabled={disabled}
          onValueChange={handleStackOfferValueChange}
        />
      )}
    </div>
  )
}

type PriceStackListProps = {
  offers: z.infer<typeof activeOfferSchema>[]
  selectedSku?: string | undefined
  condition?: string | undefined
  disabled: boolean
  onValueChange: (value: unknown) => void
}

function PriceStackList({
  offers,
  selectedSku,
  condition,
  disabled,
  onValueChange,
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
      {/* Controlled by the selected SKU, so a swipe/click cannot desync the
          painted state from the selected offer. `flex-row` is not wanted here —
          the coss RadioGroup base is already flex-col, which is the stack. */}
      <RadioGroup
        value={selectedSku ?? null}
        onValueChange={onValueChange}
        aria-label={`Available ${condition?.replace(/_/g, " ") ?? ""} devices`}
        className='flex flex-col gap-2.5'
      >
        {offers.map((offer, idx) => {
          const isCheapest = idx === 0
          const discountText = offer.discount_badge
          const cosmetic = offer.metadata?.cosmetic_notes
          const battery = offer.battery_health
          const includesStr = offer.includes.join(", ")

          return (
            // A Label wrapping a visually-hidden Radio — the same composition
            // the condition and storage cards above use. It must NOT be a
            // Button: `buttonVariants` carries a responsive height pair
            // (`h-9 sm:h-8`), and tailwind-merge does not resolve a responsive
            // variant against a base one, so a local `h-auto` is dead from
            // 640px up and every one of these multi-line cards collapsed to
            // 32px and clipped its price row.
            <Label
              key={offer.sku}
              className={cn(
                "group relative flex cursor-pointer flex-col items-start justify-start gap-0 rounded-2xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.99]",
                "border-border bg-muted/30 hover:border-foreground/30 hover:bg-card",
                "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:shadow-xs",
              )}
            >
              <Radio
                value={offer.sku}
                disabled={disabled}
                className='sr-only'
              />
              <div className='flex items-center justify-between w-full'>
                <span className='font-mono font-black text-foreground'>
                  {formatPrice(offer.price)}
                </span>
                {isCheapest && (
                  <Badge
                    variant='success'
                    size='sm'
                    className='rounded-full uppercase tracking-wider'
                  >
                    Best Price
                  </Badge>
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
            </Label>
          )
        })}
      </RadioGroup>
    </div>
  )
}

type StorageButtonProps = {
  storage: string
  disabled: boolean
}

function StorageButton({ storage, disabled }: StorageButtonProps) {
  return (
    <Label
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group flex h-11 cursor-pointer items-center justify-center rounded-2xl border-2 px-5 text-sm font-semibold transition-all duration-200 active:scale-95",
        "border-border bg-muted/30 text-foreground hover:border-foreground/30 hover:bg-card",
        // The card's selected look is driven by the nested Radio's state via
        // :has(), which is how coss composes a card radio — the Radio stays a
        // plain control and the Label is the surface.
        "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:font-bold has-data-checked:text-primary has-data-checked:shadow-xs",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      <Radio value={storage} disabled={disabled} className='sr-only' />
      {storage}
    </Label>
  )
}

type ColorSwatchProps = {
  color: string
  hex: string
  isLight: boolean
  disabled: boolean
}

function ColorSwatch({ color, hex, isLight, disabled }: ColorSwatchProps) {
  return (
    <Swatch
      value={color}
      hex={hex}
      isLight={isLight}
      disabled={disabled}
      aria-label={`Select color ${color}`}
    />
  )
}

type ConditionButtonProps = {
  offer: z.infer<typeof activeOfferSchema>
  disabled: boolean
}

function ConditionButton({ offer, disabled }: ConditionButtonProps) {
  return (
    <Label
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group flex cursor-pointer flex-col items-start justify-center rounded-2xl border-2 px-4 py-2 transition-all duration-200 ease-out active:scale-95",
        "border-border bg-muted/30 hover:border-foreground/30 hover:bg-card",
        // Selected styling comes from the nested Radio via :has() — see the
        // storage chip above for why the Radio itself carries no children.
        "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:shadow-xs",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      <Radio value={offer.condition} disabled={disabled} className='sr-only' />
      <span className='text-sm font-semibold capitalize text-foreground group-has-data-checked:text-primary'>
        {offer.condition.replace(/_/g, " ")}
      </span>
      <span className='mt-0.5 font-mono text-[11px] leading-none tracking-tight text-muted-foreground'>
        from {formatPrice(offer.price)}
      </span>
    </Label>
  )
}
