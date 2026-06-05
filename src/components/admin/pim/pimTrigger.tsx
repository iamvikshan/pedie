'use client'

import { useState } from 'react'
import { TbBraces } from 'react-icons/tb'
import { Button } from '@/components/ui/button'
import { UniversalImporter } from './universalImporter'

export function PimTrigger() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant='secondary'
        className='flex items-center gap-2 cursor-pointer'
        aria-label='Open PIM Importer'
      >
        <TbBraces className='h-4 w-4' />
        <span>PIM Importer</span>
      </Button>

      <UniversalImporter isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
