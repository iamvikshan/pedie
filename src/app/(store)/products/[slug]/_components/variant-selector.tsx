"use client"

import { Swatch } from "@/app/(store)/_components/swatch"
import { formatPrice } from "@/lib/format"
import { Label } from "@/components/ui/label"
import { Radio, RadioGroup } from "@/components/ui/radio-group"
import { activeOfferSchema, siblingVariantSchema } from "@schemas/offers"
import { OfferStack } from "./offer-stack"
import { resolveOffer } from "@lib/catalog/resolveOffer"
import React, { useCallback, useMemo } from "react"
import type { z } from "@schemas/supazod"
import { cn } from "@utils/cn"

type PdpOffer = z.infer<typeof activeOfferSchema>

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
  "brand new": 0,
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

  /**
   * The whole grade ladder, and each chip carrying THE OFFER IT LANDS ON.
   *
   * A price taken from the cheapest of that grade ANYWHERE in the product lets
   * a chip read "New from KES 89,999" while the New you would actually get from
   * here costs something else — a number true of the catalogue and false of the
   * tap. Resolving each chip through the same rule the click uses makes the two
   * agree by construction.
   */
  const uniqueConditions = useMemo(() => {
    const grades = [...new Set(offers.map(o => o.condition))]
    return grades
      .map(condition =>
        resolveOffer<PdpOffer>(
          offers,
          {
            condition,
            storage: currentSibling?.storage,
            color: currentSibling?.color,
          },
          "condition",
        ),
      )
      .filter((o): o is PdpOffer => o !== undefined)
      .sort(
        (a, b) =>
          (CONDITION_QUALITY_ORDER[a.condition] ?? 99) -
          (CONDITION_QUALITY_ORDER[b.condition] ?? 99),
      )
  }, [offers, currentSibling?.storage, currentSibling?.color])

  /**
   * FROM THE OFFERS, not from the variants. `get_pdp_data` returns every active
   * variant including ones with no active offer, so deriving these from
   * `siblings` could render a storage nothing is actually sold in — and that
   * chip would be inert, which is the whole failure `resolveOffer` exists to
   * make impossible. The guarantee only holds while every chip comes from the
   * same list the resolver searches.
   *
   * No variant in the catalogue is offer-less today, so this changes nothing
   * now; it stops the guarantee from being one deactivated offer away from
   * false.
   */
  const storages = useMemo(
    () => [...new Set(offers.map(o => o.storage).filter(Boolean))] as string[],
    [offers],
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

  // Every chip resolves through the tapped axis, so none can be inert. See
  // `resolve-offer.ts` for why the tap wins and the order the rest yield in.
  const handleSelectCondition = useCallback(
    (condOffer: (typeof offers)[number]) => {
      if (disabled) return
      const match = resolveOffer<PdpOffer>(
        offers,
        {
          condition: condOffer.condition,
          storage: currentSibling?.storage,
          color: currentSibling?.color,
        },
        "condition",
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, offers, onSelectOffer],
  )

  const handleSelectStorage = useCallback(
    (storage: string) => {
      if (disabled) return
      const match = resolveOffer<PdpOffer>(
        offers,
        {
          condition: selectedOffer?.condition,
          storage,
          color: currentSibling?.color,
        },
        "storage",
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, offers, onSelectOffer],
  )

  const handleSelectColor = useCallback(
    (color: string) => {
      if (disabled) return
      const match = resolveOffer<PdpOffer>(
        offers,
        {
          condition: selectedOffer?.condition,
          storage: currentSibling?.storage,
          color,
        },
        "color",
      )
      if (match) onSelectOffer(match)
    },
    [disabled, currentSibling, selectedOffer, offers, onSelectOffer],
  )

  const variantOffers = useMemo(() => {
    if (!currentSibling) return []
    return offers.filter(o => o.product_id === currentSibling.product_id)
  }, [offers, currentSibling])

  const matchingOffersForCondition = useMemo(() => {
    if (!selectedOffer) return []
    return variantOffers
      .filter(o => o.condition === selectedOffer.condition)
      .sort((a, b) => a.sale_price - b.sale_price)
  }, [variantOffers, selectedOffer])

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
    handleConditionValueChange,
    handleStorageValueChange,
    handleColorValueChange,
  }
}

export default function VariantSelector(props: VariantSelectorProps) {
  const { siblings, selectedOffer, onSelectOffer, disabled = false } = props
  const {
    currentSibling,
    uniqueConditions,
    storages,
    availableColors,
    matchingOffersForCondition,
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
          {/* A GRID, not a wrap. Content-width chips in a flex-wrap gave every
              chip a different width and left a ragged last row, so the set read
              as debris rather than a scale. Equal columns also keep the two
              lines inside each chip aligned with its neighbours'. */}
          <RadioGroup
            value={selectedOffer?.condition}
            onValueChange={handleConditionValueChange}
            className='grid grid-cols-2 gap-2.5 sm:grid-cols-3'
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
            className='grid grid-cols-2 gap-2.5 sm:grid-cols-3'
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

      {/* 4. Siblings — the other units of this EXACT configuration. Same
             condition, storage and color, so price and the reason for it are
             all that separate them. Clicking one points the page at it and
             nothing more; the buy box above is where it is bought. */}
      <OfferStack
        siblings={matchingOffersForCondition}
        selectedOffer={selectedOffer}
        onSelectOffer={onSelectOffer}
        disabled={disabled}
      />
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
      <Radio value={storage} disabled={disabled} visuallyHidden />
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
      <Radio value={offer.condition} disabled={disabled} visuallyHidden />
      <span className='text-sm font-semibold capitalize text-foreground group-has-data-checked:text-primary'>
        {offer.condition.replace(/_/g, " ")}
      </span>
      <span className='mt-0.5 font-mono text-[11px] leading-none tracking-tight text-muted-foreground'>
        from {formatPrice(offer.sale_price)}
      </span>
    </Label>
  )
}
