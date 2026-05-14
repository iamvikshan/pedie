import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { TbPhoto } from 'react-icons/tb'

interface BaseCardProps {
  href: string
  /** When provided, the card renders as `<a>` with target/rel for external links */
  target?: string
  rel?: string
  ariaLabel: string
  /** Image URL; falls back to fallbackIcon (or a TbPhoto) when absent */
  image?: string
  /** Alt text for the image; required when image is provided */
  imageAlt?: string
  /** Optional override for the empty-state icon */
  fallbackIcon?: ReactNode
  title: string
  /** Badge slots overlaid on the image */
  badges?: {
    topLeft?: ReactNode
    topRight?: ReactNode
  }
  /** Footer content (typically <PriceDisplay />) */
  footer: ReactNode
}

/**
 * Shared visual shell for product/listing cards. Server component.
 *
 * Pricing logic must NOT live here -- pass a footer (e.g. <PriceDisplay />).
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
    'group flex flex-col glass rounded-lg shadow-sm overflow-hidden transition-colors duration-300 border border-pedie-border hover:border-pedie-accent/30'

  const inner = (
    <>
      <div className='relative aspect-[3/4] bg-pedie-surface w-full overflow-hidden'>
        {image ? (
          <Image
            src={image}
            alt={imageAlt ?? title}
            fill
            className='object-contain transition-transform duration-300 group-hover:scale-105'
            sizes='(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'
          />
        ) : (
          <div className='w-full h-full flex items-center justify-center text-pedie-text-muted'>
            {fallbackIcon ?? (
              <TbPhoto className='w-12 h-12' aria-hidden='true' />
            )}
          </div>
        )}

        {badges?.topLeft && (
          <div className='absolute top-2 left-2 flex flex-col gap-2'>
            {badges.topLeft}
          </div>
        )}
        {badges?.topRight && (
          <div className='absolute top-2 right-2 flex flex-col gap-1.5 items-end'>
            {badges.topRight}
          </div>
        )}
      </div>

      <div className='p-4 flex flex-col flex-grow'>
        <h3 className='text-sm font-semibold text-pedie-text mb-1 line-clamp-2'>
          {title}
        </h3>
        <div className='mt-auto pt-3 border-t border-pedie-border min-h-[60px]'>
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
