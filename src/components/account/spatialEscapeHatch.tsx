'use client'

import Link from 'next/link'
import { TbArrowLeft } from 'react-icons/tb'
import { GlassDock, DockItem } from '@components/ui/glassDock'

export function SpatialEscapeHatch() {
  return (
    <GlassDock
      variant='default'
      // Outer glass becomes the visible circle: sized and without internal padding
      className='fixed top-4 left-4 md:top-6 md:left-6 z-50 rounded-full shrink-0 h-10 w-10 md:h-12 md:w-12'
    >
      <DockItem
        variant='default'
        as={Link}
        href='/shop'
        aria-label='Return to Storefront'
        // Fill the glass parent and remove the pseudo-element hit area
        fill
        hitArea='none'
        className='flex items-center justify-center p-0'
      >
        <TbArrowLeft className='h-5 w-5 md:h-6 md:w-6' />
      </DockItem>
    </GlassDock>
  )
}
