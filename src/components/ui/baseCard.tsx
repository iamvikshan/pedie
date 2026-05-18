import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TbPhoto } from 'react-icons/tb'

interface BaseCardProps {
  href: string
  target?: string
  rel?: string
  ariaLabel: string
  image?: string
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
  // 1. The Physics
  const className =
    'group flex flex-col h-full w-full rounded-3xl bg-surface border border-border/50 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/5 active:scale-[0.98] overflow-hidden'

  const inner = (
    <>
      {/* 2. The Stage */}
      {/* Upgraded to aspect-square. Added a subtle frosted background so transparent device PNGs pop. */}
      <div className='relative w-full aspect-square bg-surface-variant/30 overflow-hidden'>
        {image ? (
          <Image
            src={image}
            alt={imageAlt ?? title}
            fill
            // FIXED: Bypassing rasterization for mathematical vector graphics!
            unoptimized={image.toLowerCase().endsWith('.svg')}
            // Added p-6 to give the hardware breathing room away from the edges
            // Increased scale to 110 on hover for a dramatic zoom effect
            className='object-contain p-6 transition-transform duration-500 ease-out group-hover:scale-110'
            sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-ink-muted/30'>
            {fallbackIcon ?? (
              <TbPhoto className='h-12 w-12' aria-hidden='true' />
            )}
          </div>
        )}

        {/* Adjusted badge positioning to account for the new rounded-3xl corners */}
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

      {/* 3. The Typography */}
      <div className='flex flex-grow flex-col p-5'>
        {/* Made the title heavier and added a subtle color transition on hover */}
        <h3 className='mb-2 line-clamp-2 text-base font-bold leading-snug text-ink transition-colors group-hover:text-primary'>
          {title}
        </h3>

        {/* Removed the hard border-t to make the price flow naturally from the title */}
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
