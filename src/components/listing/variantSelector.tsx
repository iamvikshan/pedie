'use client'

import React from 'react'
import { formatKes } from '@/lib/pricing'
import type { Listing, ConditionGrade } from '@app-types/product'
import { TbCheck } from 'react-icons/tb'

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
    <div className='flex flex-col gap-8' role='group'>
      {/* 1. Storage - Auto Wrapping */}
      {storages.length > 1 && (
        <div>
          <div className='flex items-center gap-2 mb-3'>
            <h3 className='text-sm font-bold uppercase tracking-widest text-ink'>
              Storage
            </h3>
            <span className='text-sm font-medium text-ink-muted'>
              {selectedListing.storage}
            </span>
          </div>
          <div className='flex flex-wrap gap-2.5' role='radiogroup'>
            {storages.map(storage => {
              const isSelected = selectedListing.storage === storage
              return (
                <button
                  key={storage}
                  onClick={() => handleSelect('storage', storage)}
                  disabled={disabled}
                  className={`flex h-11 items-center justify-center px-5 rounded-2xl text-sm transition-all duration-200 active:scale-95 ${
                    isSelected
                      ? 'border-2 border-primary bg-primary/5 text-primary font-bold shadow-sm'
                      : 'border-2 border-border bg-surface-variant/30 text-ink font-semibold hover:border-ink/30 hover:bg-surface'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {storage}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. Colors - Database Driven Swatches */}
      {colors.length > 1 && (
        <div>
          <div className='flex items-center gap-2 mb-3'>
            <h3 className='text-sm font-bold uppercase tracking-widest text-ink'>
              Color
            </h3>
            <span className='text-sm font-medium text-ink-muted'>
              {selectedListing.color}
            </span>
          </div>
          <div className='flex flex-wrap gap-3' role='radiogroup'>
            {colors.map(color => {
              const isSelected = selectedListing.color === color

              // Find the hex directly from the listing data
              const matchingListing = availableListings.find(
                l => l.color === color
              )
              const hex = matchingListing?.color_hex || null

              const isLightColor =
                hex?.toLowerCase() === '#ffffff' ||
                hex?.toLowerCase() === '#f5e6d3'

              return (
                <button
                  key={color}
                  onClick={() => handleSelect('color', color)}
                  disabled={disabled}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-all active:scale-95 ${
                    disabled ? 'opacity-50 cursor-not-allowed' : ''
                  } ${isSelected ? 'ring-1 ring-ink ring-offset-2 scale-110' : 'hover:scale-105'}`}
                  aria-pressed={isSelected}
                >
                  <span
                    className={`flex h-full w-full items-center justify-center rounded-full border shadow-sm ${isLightColor ? 'border-border' : 'border-black/10'}`}
                    style={hex ? { backgroundColor: hex } : undefined}
                  >
                    {isSelected && (
                      <TbCheck
                        className={`h-4 w-4 ${isLightColor ? 'text-ink' : 'text-white'}`}
                        strokeWidth={3}
                      />
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. Condition - Snug Flex-Wrap Tags */}
      <div>
        <div className='flex items-center gap-2 mb-3'>
          <h3 className='text-sm font-bold uppercase tracking-widest text-ink'>
            Condition
          </h3>
          <span className='text-sm font-medium text-ink-muted capitalize'>
            {selectedListing.condition}
          </span>
        </div>
        <div className='flex flex-wrap gap-2.5' role='radiogroup'>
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
              <button
                key={condition}
                onClick={() => handleSelect('condition', condition)}
                disabled={disabled}
                className={`flex flex-col items-start justify-center px-3 py-2 rounded-2xl transition-all duration-200 ease-out active:scale-95 ${
                  isSelected
                    ? 'border-2 border-primary bg-primary/5 shadow-sm'
                    : 'border-2 border-border bg-surface-variant/30 hover:border-ink/30 hover:bg-surface'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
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
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
