'use client'

import { TbBraces } from 'react-icons/tb'
import { Button } from '@/components/ui/button'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'

export function PimTrigger() {
  const { openNew } = useAdminOverlay()

  return (
    <Button
      onClick={() => {
        openNew('pim-import')
      }}
      variant='secondary'
      size='sm'
      className='flex items-center gap-2 cursor-pointer'
      aria-label='Open PIM Importer'
    >
      <TbBraces className='h-4 w-4' />
      <span className='hidden sm:inline'>PIM Importer</span>
    </Button>
  )
}
