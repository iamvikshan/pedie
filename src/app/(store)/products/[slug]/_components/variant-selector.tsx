"use client"

import React from "react"
import { formatKes } from "@/lib/format/price"
import { Swatch } from "@/app/(store)/_components/swatch"
import { Radio } from "@/app/(store)/_components/radio"
import { useRouter } from "next/navigation"
import { z } from "zod"
import {
  siblingVariantAirlockSchema,
  activeOfferAirlockSchema,
} from "@/lib/schemas/offers"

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
  const router = useRouter()

  const currentSibling = siblings.find(s => s.slug === currentSlug)

  // Extract unique storages and colors from siblings
  const storages = [
    ...new Set(siblings.map(s => s.storage).filter(Boolean)),
  ] as string[]
  const colors = [
    ...new Set(siblings.map(s => s.color).filter(Boolean)),
  ] as string[]

  const handleSelectStorage = (storage: string) => {
    if (disabled) return
    // Match with current color if possible
    const match =
      siblings.find(
        s => s.storage === storage && s.color === currentSibling?.color,
      ) ?? siblings.find(s => s.storage === storage)
    if (match) {
      router.replace("/products/" + match.slug, { scroll: false })
    }
  }

  const handleSelectColor = (color: string) => {
    if (disabled) return
    // Match with current storage if possible
    const match =
      siblings.find(
        s => s.color === color && s.storage === currentSibling?.storage,
      ) ?? siblings.find(s => s.color === color)
    if (match) {
      router.replace("/products/" + match.slug, { scroll: false })
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      {/* 1. Storage Selection */}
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
                <Radio
                  key={storage}
                  name='storage'
                  value={storage}
                  checked={isSelected}
                  onChange={() => {
                    handleSelectStorage(storage)
                  }}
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
            })}
          </div>
        </fieldset>
      )}

      {/* 2. Color Selection */}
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
              const isLight = matchingSibling?.is_light ?? false

              return (
                <Swatch
                  key={color}
                  name='color'
                  value={color}
                  hex={hex}
                  isLight={isLight}
                  checked={isSelected}
                  onChange={() => {
                    handleSelectColor(color)
                  }}
                  disabled={disabled}
                  aria-label={`Select color ${color}`}
                />
              )
            })}
          </div>
        </fieldset>
      )}

      {/* 3. Condition Selection (within the current variant room) */}
      {offers.length > 0 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Condition
            </span>
            <span className='text-sm font-medium text-ink-muted capitalize'>
              {selectedOffer?.condition}
            </span>
          </legend>
          <div className='flex flex-wrap gap-2.5'>
            {offers.map(offer => {
              const isSelected = selectedOffer?.sku === offer.sku
              return (
                <Radio
                  key={offer.sku}
                  name='condition'
                  value={offer.condition}
                  checked={isSelected}
                  onChange={() => {
                    onSelectOffer(offer)
                  }}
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
                      {formatKes(offer.price ?? 0)}
                    </span>
                  </div>
                </Radio>
              )
            })}
          </div>
        </fieldset>
      )}
    </div>
  )
}
