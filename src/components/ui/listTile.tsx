import Link from 'next/link'
import type { ReactNode } from 'react'

export interface ListTileProps {
  href?: string
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  className?: string
  alignItems?: 'center' | 'start'
  interactive?: boolean
}

export function ListTile({
  href,
  leading,
  title,
  subtitle,
  trailing,
  className = '',
  alignItems = 'center',
  interactive = false,
}: ListTileProps) {
  const alignmentClass =
    alignItems === 'center' ? 'items-center' : 'items-start'
  const baseClassName = `flex flex-row gap-4 ${alignmentClass} w-full`
  const interactiveClassName =
    interactive || href
      ? 'hover:bg-surface-variant/50 transition-colors cursor-pointer'
      : ''
  const combinedClassName =
    `${baseClassName} ${interactiveClassName} ${className}`.trim()

  const content = (
    <>
      {leading && <div className='shrink-0'>{leading}</div>}
      <div className='flex flex-1 flex-col min-w-0'>
        <div className='text-sm font-bold text-ink'>{title}</div>
        {subtitle && <div className='text-sm text-ink-muted'>{subtitle}</div>}
      </div>
      {trailing && <div className='shrink-0'>{trailing}</div>}
    </>
  )

  if (href) {
    return (
      <Link href={href} className={combinedClassName}>
        {content}
      </Link>
    )
  }

  return <div className={combinedClassName}>{content}</div>
}
