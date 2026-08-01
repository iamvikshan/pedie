import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { IconArrowRight } from "@tabler/icons-react"
import type { ReactNode } from "react"

type SectionProps = {
  title: ReactNode | string
  subtitle?: string
  actionLink?: string
  actionLabel?: string
  headerContent?: ReactNode
  children: ReactNode
}

export function Section({
  title,
  subtitle,
  actionLink,
  actionLabel = "View All",
  headerContent,
  children,
}: SectionProps) {
  return (
    <section className='w-full pedie-container py-8 md:py-12'>
      <div className='mb-6 flex flex-col gap-5 md:flex-row md:items-end md:justify-between'>
        <div className='flex flex-col items-start gap-4 xl:flex-row xl:items-center xl:gap-8'>
          <div className='flex flex-col'>
            <h2 className='text-2xl font-extrabold tracking-tight text-foreground md:text-3xl'>
              {title}
            </h2>
            {subtitle && (
              <p className='mt-2 text-base text-muted-foreground md:text-lg'>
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
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden md:inline-flex text-sm font-bold hover:text-primary shrink-0 gap-1 group",
            )}
          >
            {actionLabel}
            <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
          </Link>
        )}
      </div>

      {children}

      {/* Mobile View All Button */}
      {actionLink && (
        <Link
          href={actionLink}
          className={cn(
            buttonVariants({ variant: "secondary" }),
            "w-full mt-6 md:hidden flex items-center justify-center gap-1 group",
          )}
        >
          {actionLabel} {title}
          <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
        </Link>
      )}
    </section>
  )
}
