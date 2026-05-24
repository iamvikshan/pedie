'use client'

import type { DataTableColumnHeaderProps } from '@app-types/ui/components'

export function DataTableColumnHeader({
  title,
  sortKey,
  currentSort,
  currentDirection,
  onSort,
}: DataTableColumnHeaderProps) {
  const isSorted = sortKey && currentSort === sortKey

  return (
    <button
      type='button'
      className='flex items-center gap-1 font-medium text-ink-muted hover:text-ink'
      onClick={() => sortKey && onSort?.(sortKey)}
      disabled={!sortKey}
    >
      {title}
      {sortKey && (
        <span className='text-xs'>
          {isSorted ? (currentDirection === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      )}
    </button>
  )
}
