import Link from 'next/link'
import { TbChevronRight, TbShoppingBag } from 'react-icons/tb'

export type BreadcrumbSegment = {
  name: string
  href?: string
}

interface BreadcrumbsProps {
  segments: BreadcrumbSegment[]
  rootName?: string
  rootHref?: string
}

export function Breadcrumbs({
  segments,
  rootName = 'Shop',
  rootHref = '/shop',
}: BreadcrumbsProps) {
  const hasSegments = segments.length > 0

  return (
    <nav
      aria-label='Breadcrumb'
      className='my-4 w-full overflow-x-auto hide-scrollbar whitespace-nowrap scroll-smooth'
    >
      <ol className='inline-flex items-center space-x-1.5 text-xs md:text-sm text-ink-muted min-w-full py-1'>
        {/* Root Anchor Element */}
        <li className='flex items-center gap-1.5'>
          <TbShoppingBag className='h-3.5 w-3.5 text-ink-muted/80' />
          {!hasSegments ? (
            <span
              className='text-ink font-semibold tracking-wide select-none'
              aria-current='page'
            >
              {rootName}
            </span>
          ) : (
            <Link
              href={rootHref}
              className='hover:text-primary transition-colors font-medium py-1 px-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20'
            >
              {rootName}
            </Link>
          )}
        </li>

        {/* Dynamic Segments */}
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1
          const isStaticElement = isLast || !segment.href

          return (
            <li
              key={`${segment.name}-${index}`}
              className='flex items-center shrink-0'
            >
              <TbChevronRight className='h-3.5 w-3.5 text-ink-muted/40 mx-1 shrink-0 select-none' />

              {isStaticElement ? (
                <span
                  className='text-ink font-semibold tracking-wide truncate max-w-[160px] md:max-w-[300px] select-none'
                  aria-current='page'
                >
                  {segment.name}
                </span>
              ) : (
                <Link
                  href={segment.href!}
                  className='hover:text-primary transition-colors font-medium py-1 px-0.5 rounded truncate max-w-[140px] md:max-w-[240px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20'
                >
                  {segment.name}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
