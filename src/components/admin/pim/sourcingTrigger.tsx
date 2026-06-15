'use client'

import { Button } from '@/components/ui/button'
import { TbRadar } from 'react-icons/tb'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'

export function SourcingTrigger() {
  const { openNew } = useAdminOverlay()

  return (
    <Button
      onClick={() => {
        openNew('sourcing-hunt')
      }}
      variant='premium'
      size='sm'
      className='gap-2 cursor-pointer'
      aria-label='Open Sourcing Importer'
    >
      <TbRadar className='h-4 w-4' />
      <span>Hunt</span>
    </Button>
  )
}
