import Link from 'next/link'
import { TbArrowRight } from 'react-icons/tb'
import type { ReactNode } from 'react'

interface SectionProps {
  title: ReactNode | string
  subtitle?: string // <-- NEW
  actionLink?: string
  actionLabel?: string
  headerContent?: ReactNode
  children: ReactNode
}

export function Section({
  title,
  subtitle,
  actionLink,
  actionLabel = 'View All',
  headerContent,
  children,
}: SectionProps) {
  return (
    <section className='w-full pedie-container py-8 md:py-12'>
      <div className='mb-6 flex flex-col gap-5 md:flex-row md:items-end md:justify-between'>
        {/* Left Side: Titles + Custom Content */}
        <div className='flex flex-col items-start gap-4 xl:flex-row xl:items-center xl:gap-8'>
          <div className='flex flex-col'>
            <h2 className='text-2xl font-extrabold tracking-tight text-ink md:text-3xl'>
              {title}
            </h2>
            {/* THE SUBTITLE SLOT */}
            {subtitle && (
              <p className='mt-2 text-base text-ink-muted md:text-lg'>
                {subtitle}
              </p>
            )}
          </div>
          {headerContent}
        </div>

        {/* Desktop View All Button */}
        {actionLink && (
          <Link
            href={actionLink}
            className='group hidden md:inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-transparent px-5 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-surface-variant hover:text-primary active:scale-95'
          >
            {actionLabel}
            <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
          </Link>
        )}
      </div>

      {children}

      {/* Mobile View All Button */}
      {actionLink && (
        <Link
          href={actionLink}
          className='group mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-border bg-surface text-sm font-bold text-ink transition-all active:scale-95 md:hidden'
        >
          {actionLabel} {title}
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        </Link>
      )}
    </section>
  )
}
