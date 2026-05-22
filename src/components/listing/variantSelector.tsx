'use client'

import React from 'react'
import {
  TbCrown,
  TbDiamond,
  TbThumbUp,
  TbCircleCheck,
  TbSparkles,
  TbTool,
  TbBulb,
} from 'react-icons/tb'
import { formatKes } from '@/lib/pricing'
import { motion, AnimatePresence } from 'motion/react'
import type { Listing, ConditionGrade } from '../../../types/product'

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
    (a, b) =>
      (a.sale_price_kes ?? a.price_kes) - (b.sale_price_kes ?? b.price_kes)
  )[0]
}

const CONDITION_ICONS: Record<ConditionGrade, React.ElementType> = {
  new: TbSparkles,
  premium: TbCrown,
  excellent: TbDiamond,
  good: TbThumbUp,
  acceptable: TbCircleCheck,
  for_parts: TbTool,
}

const CONDITION_COLORS: Record<ConditionGrade, string> = {
  new: 'text-badge-new',
  premium: 'text-badge-premium',
  excellent: 'text-badge-excellent',
  good: 'text-badge-good',
  acceptable: 'text-badge-acceptable',
  for_parts: 'text-badge-for-parts',
}

// NEW: Clear, reassuring descriptions for each condition
const CONDITION_DESCRIPTIONS: Record<ConditionGrade, string> = {
  new: 'Flawless. Brand new, unused device in original packaging.',
  premium:
    'Almost no signs of use. Body may have very light micro-scratches. Screen is flawless. 100% functional.',
  excellent:
    'Light signs of wear. Body may have faint scratches. Screen has no scratches. 100% functional.',
  good: 'Signs of wear. Body may have visible scratches and dents. Screen may have light scratches. 100% functional.',
  acceptable:
    'Heavy signs of wear. Visible scratches and dents. Screen may have noticeable scratches but is fully functional.',
  for_parts: 'For parts or repair only. Does not function normally.',
}

const COLOR_MAP: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  blue: '#3b82f6',
  red: '#ef4444',
  green: '#22c55e',
  gold: '#f59e0b',
  silver: '#c0c0c0',
  gray: '#6b7280',
  grey: '#6b7280',
  pink: '#ec4899',
  purple: '#a855f7',
  'space black': '#1a1a2e',
  'space gray': '#4a4a5a',
  'space grey': '#4a4a5a',
  'desert titanium': '#b5a38a',
  'natural titanium': '#c4b8a8',
  'blue titanium': '#4a6fa5',
  'black titanium': '#2d2d2d',
  'titanium black': '#2d2d2d',
  'titanium gray': '#7a7a7a',
  'titanium grey': '#7a7a7a',
  midnight: '#1c1c3a',
  starlight: '#f5e6d3',
  obsidian: '#1a1a1a',
  hazel: '#8b7355',
  coral: '#ff7f7f',
  'product red': '#ef4444',
}

function getColorHex(colorName: string): string | null {
  return COLOR_MAP[colorName.toLowerCase()] ?? null
}

export default function VariantSelector({
  listings,
  selectedListing,
  onSelect,
  disabled = false,
  betterDeal,
  savings,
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
    <div className='space-y-8' role='group' aria-label='Variant options'>
      {/* 1. Colors */}
      {colors.length > 1 && (
        <div>
          <h3 className='mb-3 text-sm font-bold uppercase tracking-widest text-ink-muted'>
            Color
          </h3>
          <div className='flex flex-wrap gap-4' role='radiogroup'>
            {colors.map(color => {
              const isSelected = selectedListing.color === color
              const hex = getColorHex(color)
              return (
                <button
                  key={color}
                  onClick={() => handleSelect('color', color)}
                  disabled={disabled}
                  className={`group relative flex min-h-11 min-w-11 flex-col items-center gap-1.5 transition-all active:scale-95 ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span
                    className={`inline-block h-10 w-10 rounded-full border shadow-sm transition-all duration-300 ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-background scale-110'
                        : 'border-border/50 hover:border-ink hover:scale-105 hover:shadow-md'
                    } ${hex === '#ffffff' || hex === '#f5e6d3' ? 'border-border' : ''}`}
                    style={hex ? { backgroundColor: hex } : undefined}
                  >
                    {!hex && (
                      <span className='flex h-full w-full items-center justify-center rounded-full bg-surface-variant text-[10px] font-bold text-ink'>
                        {color.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[11px] transition-colors ${isSelected ? 'font-bold text-primary' : 'font-medium text-ink-muted group-hover:text-ink'}`}
                  >
                    {color}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. Storage */}
      {storages.length > 1 && (
        <div>
          <h3 className='mb-3 text-sm font-bold uppercase tracking-widest text-ink-muted'>
            Storage
          </h3>
          <div className='flex flex-wrap gap-2.5' role='radiogroup'>
            {storages.map(storage => {
              const isSelected = selectedListing.storage === storage
              return (
                <button
                  key={storage}
                  onClick={() => handleSelect('storage', storage)}
                  disabled={disabled}
                  className={`flex h-11 items-center justify-center px-5 rounded-full text-sm transition-all duration-200 active:scale-95 ${
                    isSelected
                      ? 'border-2 border-primary bg-primary/5 text-primary font-bold shadow-sm'
                      : 'border-2 border-border/50 bg-surface-variant/30 text-ink font-semibold hover:border-ink/50 hover:bg-surface'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {storage}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. Condition (With Built-In Trust Explainer & Deal Nudge) */}
      <div>
        <h3 className='mb-3 text-sm font-bold uppercase tracking-widest text-ink-muted'>
          Condition
        </h3>
        <div className='flex flex-col gap-3' role='radiogroup'>
          {conditions.map(condition => {
            const isSelected = selectedListing.condition === condition
            const Icon = CONDITION_ICONS[condition] || TbCircleCheck
            const colorClass = CONDITION_COLORS[condition] || 'text-ink'

            let conditionPrice = 0
            const conditionMatches = availableListings.filter(
              l => l.condition === condition
            )
            if (conditionMatches.length > 0) {
              const bestMatch = findBestMatch(
                availableListings,
                selectedListing,
                'condition',
                condition
              )
              conditionPrice = bestMatch.sale_price_kes ?? bestMatch.price_kes
            }

            return (
              <div key={condition} className='flex flex-col'>
                <button
                  onClick={() => handleSelect('condition', condition)}
                  disabled={disabled}
                  className={`flex w-full items-center justify-between p-4 rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] relative z-10 ${
                    isSelected
                      ? 'border border-primary bg-primary/5 ring-1 ring-primary shadow-md'
                      : 'border border-border/50 bg-surface-variant/30 hover:border-primary/50 hover:bg-surface hover:shadow-sm'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className='flex items-center gap-3 text-base font-bold'>
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-sm ${colorClass}`}
                    >
                      <Icon className='h-5 w-5' aria-hidden='true' />
                    </div>
                    <span className='capitalize text-ink'>{condition}</span>
                  </div>
                  {conditionPrice > 0 && (
                    <span
                      className={`text-base tracking-tight font-mono ${isSelected ? 'font-extrabold text-primary' : 'font-bold text-ink-muted'}`}
                    >
                      {formatKes(conditionPrice)}
                    </span>
                  )}
                </button>

                {/* Progressive Disclosure: Only explain the condition if it's currently selected */}
                <AnimatePresence>
                  {isSelected && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -10 }}
                      animate={{ opacity: 1, height: 'auto', y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -10 }}
                      className='overflow-hidden px-4 pt-3 pb-2'
                    >
                      <p className='text-sm text-ink-muted leading-relaxed'>
                        {CONDITION_DESCRIPTIONS[condition]}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>

        {/* INLINE DEAL NUDGE */}
        {betterDeal && savings && savings > 0 && !disabled && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className='mt-4 flex items-start gap-3 rounded-2xl bg-success/10 border border-success/20 p-4'
          >
            <TbBulb className='mt-0.5 h-5 w-5 text-success shrink-0' />
            <div className='flex flex-col'>
              <span className='text-sm font-bold text-ink'>Pedie Tip</span>
              <span className='text-sm text-ink-muted'>
                You can save{' '}
                <strong className='text-success font-mono'>
                  {formatKes(savings)}
                </strong>{' '}
                by switching to{' '}
                <button
                  onClick={() => onSelect?.(betterDeal)}
                  className='font-bold text-ink hover:underline capitalize'
                >
                  {betterDeal.condition}
                </button>{' '}
                condition.
              </span>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
