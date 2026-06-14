import React from 'react'
import { GlassDock, DockItem } from '@/components/ui/glassDock'
import { TbX } from 'react-icons/tb'
import type { IconType } from 'react-icons'

export interface BulkAction<T> {
  label: string
  icon: IconType
  onClick: (items: T[]) => void | Promise<void>
  variant?: 'default' | 'danger'
}

interface GridBulkActionDockProps<T> {
  selectedItems: T[]
  onClear: () => void
  actions: BulkAction<T>[]
}

export function GridBulkActionDock<T>({
  selectedItems,
  onClear,
  actions,
}: GridBulkActionDockProps<T>) {
  const count = selectedItems.length
  if (count === 0) return null

  return (
    <div className='fixed bottom-6 left-1/2 -translate-x-1/2 z-50'>
      <GlassDock
        variant='default'
        pill
        className='shadow-2xl flex items-center gap-2 px-4 py-2 border border-border/40'
      >
        <span className='text-sm font-medium text-ink px-2'>
          {count} selected
        </span>
        <div className='w-px h-4 bg-border mx-1' />

        {actions.map((action, idx) => {
          const isDanger = action.variant === 'danger'
          const itemTextClass = isDanger
            ? 'text-error hover:text-error/80'
            : 'text-ink-muted hover:text-ink'

          return (
            <DockItem
              key={idx}
              as='button'
              variant='default'
              onClick={() => action.onClick(selectedItems)}
              className={`gap-2 w-auto px-3 flex items-center ${itemTextClass}`}
            >
              <action.icon className='size-4' /> {action.label}
            </DockItem>
          )
        })}

        <DockItem
          as='button'
          variant='default'
          onClick={onClear}
          className='text-ink-muted hover:text-ink ml-2 flex items-center'
        >
          <TbX className='size-4' />
        </DockItem>
      </GlassDock>
    </div>
  )
}
