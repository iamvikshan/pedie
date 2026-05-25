'use client'

import React from 'react'
import { formatKes } from '@/lib/pricing'
import type { Listing, ConditionGrade } from '@app-types/product'
import { Swatch } from '@/components/ui/inputs/swatch'

type VariantDimension = 'storage' | 'color' | 'condition'

interface VariantSelectorProps {
  listings: Listing[]
  selectedListing: Listing
  onSelect?: (listing: Listing) => void
  disabled?: boolean
  betterDeal?: Listing | null
  savings?: number
}

export function findBestMatch(
  listings: Listing[],
  current: Listing,
  dimension: VariantDimension,
  value: string
): Listing {
  const available = listings.filter(
    l => l.status !== 'sold' && l.status !== 'reserved'
  )
  if (available.length === 0) return current

  const matchingValue = available.filter(
    l => l[dimension as keyof Listing] === value
  )
  if (matchingValue.length === 0) return current

  let bestScore = -1
  let bestMatches: Listing[] = []

  for (const listing of matchingValue) {
    let score = 0
    if (listing.storage === current.storage && dimension !== 'storage') score++
    if (listing.color === current.color && dimension !== 'color') score++
    if (listing.condition === current.condition && dimension !== 'condition')
      score++

    if (score > bestScore) {
      bestScore = score
      bestMatches = [listing]
    } else if (score === bestScore) {
      bestMatches.push(listing)
    }
  }

  if (bestMatches.length === 1) return bestMatches[0]

  return bestMatches.sort(
    (a, b) => a.effective_price_kes - b.effective_price_kes
  )[0]
}

export default function VariantSelector({
  listings,
  selectedListing,
  onSelect,
  disabled = false,
}: VariantSelectorProps) {
  const availableListings = listings.filter(
    l => l.status !== 'sold' && l.status !== 'reserved'
  )

  const storages = Array.from(
    new Set(availableListings.map(l => l.storage).filter(Boolean))
  ) as string[]
  const colors = Array.from(
    new Set(availableListings.map(l => l.color).filter(Boolean))
  ) as string[]
  const conditions = Array.from(
    new Set(availableListings.map(l => l.condition).filter(Boolean))
  ) as ConditionGrade[]

  const handleSelect = (dimension: VariantDimension, value: string) => {
    if (disabled || !onSelect) return
    const bestMatch = findBestMatch(
      availableListings,
      selectedListing,
      dimension,
      value
    )
    if (bestMatch && bestMatch.id !== selectedListing.id) {
      onSelect(bestMatch)
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      {/* 1. Storage - Auto Wrapping */}
      {storages.length > 1 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Storage
            </span>
            <span className='text-sm font-medium text-ink-muted'>
              {selectedListing.storage}
            </span>
          </legend>
          <div className='flex flex-wrap gap-2.5'>
            {storages.map(storage => {
              const isSelected = selectedListing.storage === storage
              return (
                <label
                  key={storage}
                  className={`cursor-pointer ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type='radio'
                    name='storage'
                    value={storage}
                    checked={isSelected}
                    onChange={() => handleSelect('storage', storage)}
                    disabled={disabled}
                    className='sr-only'
                  />
                  <div
                    className={`flex h-11 items-center justify-center px-5 rounded-2xl text-sm transition-all duration-200 active:scale-95 ${
                      isSelected
                        ? 'border-2 border-primary bg-primary/5 text-primary font-bold shadow-sm'
                        : 'border-2 border-border bg-surface-variant/30 text-ink font-semibold hover:border-ink/30 hover:bg-surface'
                    }`}
                  >
                    {storage}
                  </div>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      {/* 2. Colors - Now powered by the Swatch primitive! */}
      {colors.length > 1 && (
        <fieldset>
          <legend className='flex items-center gap-2 mb-3'>
            <span className='text-sm font-bold uppercase tracking-widest text-ink'>
              Color
            </span>
            <span className='text-sm font-medium text-ink-muted'>
              {selectedListing.color}
            </span>
          </legend>
          <div className='flex flex-wrap gap-3'>
            {colors.map(color => {
              const isSelected = selectedListing.color === color
              const matchingListing = availableListings.find(
                l => l.color === color
              )
              const hex = matchingListing?.color_hex || '#cccccc' // Fallback gray

              return (
                <Swatch
                  key={color}
                  name='color'
                  value={color}
                  hex={hex}
                  checked={isSelected}
                  onChange={() => handleSelect('color', color)}
                  disabled={disabled}
                  aria-label={`Select color ${color}`}
                />
              )
            })}
          </div>
        </fieldset>
      )}

      {/* 3. Condition - Snug Flex-Wrap Tags */}
      <fieldset>
        <legend className='flex items-center gap-2 mb-3'>
          <span className='text-sm font-bold uppercase tracking-widest text-ink'>
            Condition
          </span>
          <span className='text-sm font-medium text-ink-muted capitalize'>
            {selectedListing.condition}
          </span>
        </legend>
        <div className='flex flex-wrap gap-2.5'>
          {conditions.map(condition => {
            const isSelected = selectedListing.condition === condition
            const bestMatch = findBestMatch(
              availableListings,
              selectedListing,
              'condition',
              condition
            )
            const conditionPrice = bestMatch.effective_price_kes

            return (
              <label
                key={condition}
                className={`cursor-pointer ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <input
                  type='radio'
                  name='condition'
                  value={condition}
                  checked={isSelected}
                  onChange={() => handleSelect('condition', condition)}
                  disabled={disabled}
                  className='sr-only'
                />
                <div
                  className={`flex flex-col items-start justify-center px-3 py-2 rounded-2xl transition-all duration-200 ease-out active:scale-95 ${
                    isSelected
                      ? 'border-2 border-primary bg-primary/5 shadow-sm'
                      : 'border-2 border-border bg-surface-variant/30 hover:border-ink/30 hover:bg-surface'
                  }`}
                >
                  <span
                    className={`text-sm capitalize ${isSelected ? 'font-bold text-primary' : 'font-semibold text-ink'}`}
                  >
                    {condition}
                  </span>
                  {conditionPrice > 0 && (
                    <span
                      className={`text-[11px] font-mono tracking-tight leading-none mt-0.5 ${isSelected ? 'text-primary' : 'text-ink-muted'}`}
                    >
                      {formatKes(conditionPrice)}
                    </span>
                  )}
                </div>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
