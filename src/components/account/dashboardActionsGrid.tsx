import React from 'react'
import { DashboardActionCard } from '@components/account/dashboardActionCard'
import { Button } from '@components/ui/button'
import { TbArrowsExchange, TbTool } from 'react-icons/tb'

interface DashboardActionsGridProps {
  className?: string
}

export function DashboardActionsGrid({
  className = '',
}: DashboardActionsGridProps) {
  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-1 gap-4 h-full ${className}`}
    >
      <DashboardActionCard
        icon={<TbArrowsExchange className='h-5 w-5' />}
        iconContainerClass='bg-info/10 text-info'
        title='Trade-In'
        action={
          <Button variant='premium' href='/trade-in' className='w-full'>
            Trade-In
          </Button>
        }
      >
        <p className='text-sm text-ink-muted line-clamp-2'>
          Trade in your old tech for cash or store credit.
        </p>
      </DashboardActionCard>
      <DashboardActionCard
        icon={<TbTool className='h-5 w-5' />}
        iconContainerClass='bg-warning/10 text-warning'
        title='Book a Repair'
        action={
          <Button variant='premium' href='/repairs' className='w-full'>
            Book Repair
          </Button>
        }
      >
        <p className='text-sm text-ink-muted line-clamp-2'>
          Book certified expert repairs for your electronics.
        </p>
      </DashboardActionCard>
    </div>
  )
}
