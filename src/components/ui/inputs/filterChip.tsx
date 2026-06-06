import React from 'react'
import { Button } from '@components/ui/button'
import { TbX } from 'react-icons/tb'

export interface FilterChipProps {
  label: string
  checked: boolean
  onChange: () => void
  onRemove?: () => void
  count?: number
  tintHex?: string
  className?: string
}

export function FilterChip({
  label,
  checked,
  onChange,
  onRemove,
  count,
  tintHex,
  className = '',
}: FilterChipProps) {
  const hasColor = !!tintHex
  return (
    <Button
      type='button'
      variant={checked ? 'premium' : 'secondary'}
      size='sm'
      onClick={checked && onRemove ? onRemove : onChange}
      className={`gap-1.5 transition-all duration-200 ${checked ? 'shadow-sm ring-1 ring-ink' : ''} ${className}`}
    >
      {hasColor && (
        <span
          className='h-3 w-3 shrink-0 rounded-full border border-black/10'
          style={{ backgroundColor: tintHex }}
        />
      )}
      <span className={hasColor ? 'capitalize' : ''}>{label}</span>
      {count !== undefined && !checked && (
        <span className='text-[10px] opacity-65 font-mono'>({count})</span>
      )}
      {checked && (
        <TbX className='h-3.5 w-3.5 ml-0.5 shrink-0 opacity-70 hover:opacity-100 transition-opacity' />
      )}
    </Button>
  )
}
