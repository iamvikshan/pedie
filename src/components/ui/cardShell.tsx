import Link from 'next/link'
import type { ReactNode } from 'react'

export interface CardShellProps {
  children: ReactNode
  href?: string
  target?: string
  rel?: string
  ariaLabel?: string
  className?: string
}

/**
 * Neutral interactive card shell. Layout-agnostic — callers apply `flex-col`
 * or `flex-row` via `className`. No primary-color hover leaks.
 */
export function CardShell({
  children,
  href,
  target,
  rel,
  ariaLabel,
  className = '',
}: CardShellProps) {
  const baseClassName =
    'group w-full rounded-3xl bg-surface border border-border/50 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-border hover:shadow-2xl active:scale-[0.98] overflow-hidden'

  const combinedClassName = `${baseClassName} ${className}`.trim()

  if (!href) {
    return <div className={combinedClassName}>{children}</div>
  }

  if (target) {
    let computedRel = rel
    if (target === '_blank') {
      const uniqueTokens = new Set<string>()
      if (rel) {
        rel.split(/\s+/).forEach(t => {
          if (t) uniqueTokens.add(t.toLowerCase())
        })
      }
      uniqueTokens.add('noopener')
      uniqueTokens.add('noreferrer')
      computedRel = Array.from(uniqueTokens).join(' ')
    } else {
      computedRel = rel ?? 'noopener noreferrer'
    }

    return (
      <a
        href={href}
        target={target}
        rel={computedRel}
        aria-label={ariaLabel}
        className={combinedClassName}
      >
        {children}
      </a>
    )
  }

  return (
    <Link href={href} aria-label={ariaLabel} className={combinedClassName}>
      {children}
    </Link>
  )
}
