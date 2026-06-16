import { Button } from '@components/ui/button'
import { TbArrowRight } from 'react-icons/tb'
import type { ReactNode } from 'react'

type SectionProps = {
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
          <Button
            href={actionLink}
            variant='ghost'
            size='sm'
            className='hidden md:inline-flex text-sm font-bold hover:text-primary shrink-0'
            trailingIcon={
              <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
            }
          >
            {actionLabel}
          </Button>
        )}
      </div>

      {children}

      {/* Mobile View All Button */}
      {actionLink && (
        <Button
          href={actionLink}
          variant='secondary'
          size='md'
          className='w-full mt-6 md:hidden'
          trailingIcon={
            <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
          }
        >
          {actionLabel} {title}
        </Button>
      )}
    </section>
  )
}
