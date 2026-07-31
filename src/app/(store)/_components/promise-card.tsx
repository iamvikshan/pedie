import { Badge } from "@components/ui/badge"
import type { PromiseData } from "@/config/promises"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { CardShell } from "@components/ui/card-shell"
import {
  IconShieldCheck,
  IconTruck,
  IconAward,
  IconArrowsExchange,
  IconTool,
} from "@tabler/icons-react"

type PromiseCardProps = {
  promise: PromiseData
}

export function PromiseCard({ promise }: PromiseCardProps) {
  const icons = {
    shield: IconShieldCheck,
    truck: IconTruck,
    award: IconAward,
    exchange: IconArrowsExchange,
    tool: IconTool,
  } as const

  const IconComponent = icons[promise.icon]
  return (
    <CardShell className='p-4 sm:p-6 justify-between min-h-[240px] sm:min-h-[340px] relative bg-gradient-to-br from-primary/3 to-transparent'>
      <div className='absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500' />

      <div className='relative z-10 flex flex-col items-start'>
        <div className='h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-5 transition-transform duration-300 group-hover:scale-110'>
          <IconComponent className='size-6' />
        </div>
        <Badge
          variant='secondary'
          size='sm'
          className='select-none rounded-full bg-primary/10 uppercase tracking-widest text-primary'
        >
          {promise.label}
        </Badge>
        <h3 className='text-xl font-heading font-black text-foreground mt-3 transition-colors group-hover:text-primary'>
          {promise.title}
        </h3>
        <p className='text-xs text-muted-foreground leading-relaxed mt-2.5 max-w-sm'>
          {promise.description}
        </p>
      </div>

      {promise.buttonText && promise.buttonHref && (
        <div className='mt-6 pt-4 border-t border-border/30 relative z-10'>
          <Link
            href={promise.buttonHref}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "w-full !justify-between !px-4 hover:!bg-primary/5 group/btn active:scale-95",
            )}
          >
            <span>{promise.buttonText}</span>
            <span className='transition-transform duration-200 group-hover/btn:translate-x-1'>
              &rarr;
            </span>
          </Link>
        </div>
      )}
    </CardShell>
  )
}
