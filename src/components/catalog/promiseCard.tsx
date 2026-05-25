import type { PromiseData } from '@/lib/data/promises'
import { Button } from '@components/ui/button'
import {
  TbShieldCheck,
  TbTruck,
  TbAward,
  TbArrowsExchange,
  TbTool,
} from 'react-icons/tb'

interface PromiseCardProps {
  promise: PromiseData
}

export function PromiseCard({ promise }: PromiseCardProps) {
  const icons = {
    shield: TbShieldCheck,
    truck: TbTruck,
    award: TbAward,
    exchange: TbArrowsExchange,
    tool: TbTool,
  } as const

  const IconComponent = icons[promise.icon] || TbShieldCheck
  return (
    <div className='group flex flex-col h-full w-full rounded-3xl bg-surface border border-border/50 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/5 active:scale-[0.98] overflow-hidden p-6 justify-between min-h-[340px] relative bg-gradient-to-br from-primary/3 to-transparent'>
      {/* Saturation glow highlight */}
      <div className='absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500' />

      <div className='relative z-10 flex flex-col items-start'>
        <div className='h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-5 transition-transform duration-300 group-hover:scale-110'>
          <IconComponent className='h-6 w-6' />
        </div>
        <span className='text-[10px] font-bold text-primary uppercase tracking-widest bg-primary/10 px-2.5 py-0.5 rounded-full select-none'>
          {promise.label}
        </span>
        <h3 className='text-xl font-heading font-black text-ink mt-3 transition-colors group-hover:text-primary'>
          {promise.title}
        </h3>
        <p className='text-xs text-ink-muted leading-relaxed mt-2.5 max-w-sm'>
          {promise.description}
        </p>
      </div>

      {promise.buttonText && promise.buttonHref && (
        <div className='mt-6 pt-4 border-t border-border/30 relative z-10'>
          <Button
            href={promise.buttonHref}
            variant='ghost'
            size='sm'
            className='w-full !justify-between !px-4 hover:!bg-primary/5 group/btn active:scale-95'
          >
            <span>{promise.buttonText}</span>
            <span className='transition-transform duration-200 group-hover/btn:translate-x-1'>
              &rarr;
            </span>
          </Button>
        </div>
      )}
    </div>
  )
}
