import Image from 'next/image'
import type { ReactNode } from 'react'
import { TbPhoto } from 'react-icons/tb'
import { CardShell } from './cardShell'

export type ProductCardProps = {
  href?: string
  target?: string
  rel?: string
  ariaLabel?: string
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
 * Opinionated portrait product card. Always renders a 1:1 image well above a
 * title + footer. Composes `CardShell` with `flex-col` layout.
 *
 * For utility/info cards that do not have a product image, use `CardShell` directly.
 */
export function ProductCard({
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
}: ProductCardProps) {
  return (
    <CardShell
      className='flex flex-col h-full'
      {...(href ? { href } : {})}
      {...(target ? { target } : {})}
      {...(rel ? { rel } : {})}
      {...(ariaLabel ? { ariaLabel } : {})}
    >
      <div className='p-2 pb-0 sm:p-3 sm:pb-0'>
        <div className='relative w-full aspect-square bg-white rounded-2xl border border-border/10 overflow-hidden shadow-sm'>
          {image ? (
            <Image
              src={image}
              alt={imageAlt ?? title}
              fill
              unoptimized={image.toLowerCase().endsWith('.svg')}
              {...(priority !== undefined ? { priority } : {})}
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
        <h3 className='mb-1 sm:mb-2 line-clamp-2 text-sm sm:text-base font-bold leading-snug text-ink transition-colors group-hover:text-ink-muted'>
          {title}
        </h3>

        <div className='mt-auto flex min-h-[60px] flex-col justify-end pt-2'>
          {footer}
        </div>
      </div>
    </CardShell>
  )
}
