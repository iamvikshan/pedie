import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TbPhoto } from 'react-icons/tb'

interface BaseCardProps {
  href: string
  target?: string
  rel?: string
  ariaLabel: string
  image?: string | null
  imageAlt?: string
  fallbackIcon?: ReactNode
  title: string
  badges?: {
    topLeft?: ReactNode
    topRight?: ReactNode
  }
  footer: ReactNode
  priority?: boolean
}

/**
 * Shared visual shell for product/listing cards. Server component.
 *
 * Pedie 2.0: Features physical tap scaling, 1:1 hardware aspect ratios, and deep hover shadows.
 */
interface CardShellProps {
  children: ReactNode
  href?: string
  target?: string
  rel?: string
  ariaLabel?: string
  className?: string
}

export function CardShell({
  children,
  href,
  target,
  rel,
  ariaLabel,
  className = '',
}: CardShellProps) {
  const baseClassName =
    'group flex flex-col h-full w-full rounded-3xl bg-surface border border-border/50 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/5 active:scale-[0.98] overflow-hidden'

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

/**
 * Shared visual shell for product/listing cards. Server component.
 *
 * Pedie 2.0: Features physical tap scaling, 1:1 hardware aspect ratios, and deep hover shadows.
 */
export function BaseCard({
  href,
  target,
  rel,
  ariaLabel,
  image,
  imageAlt,
  fallbackIcon,
  title,
  badges,
  footer,
  priority,
}: BaseCardProps) {
  return (
    <CardShell href={href} target={target} rel={rel} ariaLabel={ariaLabel}>
      <div className='p-2 pb-0 sm:p-3 sm:pb-0'>
        <div className='relative w-full aspect-square bg-white rounded-2xl border border-border/10 overflow-hidden shadow-sm'>
          {image ? (
            <Image
              src={image}
              alt={imageAlt ?? title}
              fill
              unoptimized={image.toLowerCase().endsWith('.svg')}
              priority={priority}
              className='object-contain p-2 sm:p-4 transition-transform duration-500 ease-out group-hover:scale-110'
              sizes='(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw'
            />
          ) : (
            <div className='flex h-full w-full items-center justify-center text-ink-muted/30 bg-surface-variant/30'>
              {fallbackIcon ?? (
                <TbPhoto className='h-12 w-12' aria-hidden='true' />
              )}
            </div>
          )}

          {badges?.topLeft && (
            <div className='absolute left-3 top-3 z-10 flex flex-col gap-2'>
              {badges.topLeft}
            </div>
          )}
          {badges?.topRight && (
            <div className='absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5'>
              {badges.topRight}
            </div>
          )}
        </div>
      </div>

      <div className='flex flex-grow flex-col p-3 sm:p-5'>
        <h3 className='mb-1 sm:mb-2 line-clamp-2 text-sm sm:text-base font-bold leading-snug text-ink transition-colors group-hover:text-primary'>
          {title}
        </h3>

        <div className='mt-auto flex min-h-[60px] flex-col justify-end pt-2'>
          {footer}
        </div>
      </div>
    </CardShell>
  )
}
