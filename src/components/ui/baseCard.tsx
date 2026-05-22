import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TbPhoto } from 'react-icons/tb'

interface BaseCardProps {
  href: string
  target?: string
  rel?: string
  ariaLabel: string
  // FIX: Explicitly accept null from database results
  image?: string | null
  imageAlt?: string
  fallbackIcon?: ReactNode
  title: string
  badges?: {
    topLeft?: ReactNode
    topRight?: ReactNode
  }
  footer: ReactNode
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
}: BaseCardProps) {
  const className =
    'group flex flex-col h-full w-full rounded-3xl bg-surface border border-border/50 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/5 active:scale-[0.98] overflow-hidden'

  const inner = (
    <>
      <div className='p-3 pb-0'>
        <div className='relative w-full aspect-square bg-white rounded-2xl border border-border/10 overflow-hidden shadow-sm'>
          {image ? (
            <Image
              src={image}
              alt={imageAlt ?? title}
              fill
              unoptimized={image.toLowerCase().endsWith('.svg')}
              className='object-contain p-4 transition-transform duration-500 ease-out group-hover:scale-110'
              sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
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

      <div className='flex flex-grow flex-col p-5'>
        <h3 className='mb-2 line-clamp-2 text-base font-bold leading-snug text-ink transition-colors group-hover:text-primary'>
          {title}
        </h3>

        <div className='mt-auto flex min-h-[60px] flex-col justify-end pt-2'>
          {footer}
        </div>
      </div>
    </>
  )

  if (target) {
    return (
      <a
        href={href}
        target={target}
        rel={rel ?? 'noopener noreferrer'}
        aria-label={ariaLabel}
        className={className}
      >
        {inner}
      </a>
    )
  }

  return (
    <Link href={href} aria-label={ariaLabel} className={className}>
      {inner}
    </Link>
  )
}
