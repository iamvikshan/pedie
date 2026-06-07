'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { TbRadar } from 'react-icons/tb'
import { type SourcingProduct } from '@/lib/data/admin/inventory'
import { SourcingImporter } from './sourcingImporter'

export interface SourcingTriggerProps {
  products: SourcingProduct[]
}

export function SourcingTrigger({ products }: SourcingTriggerProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant='premium'
        className='gap-2'
        aria-label='Open Sourcing Importer'
      >
        <TbRadar className='h-4 w-4' />
        <span>Sourcing Hunt</span>
      </Button>

      <SourcingImporter
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        products={products}
      />
    </>
  )
}
