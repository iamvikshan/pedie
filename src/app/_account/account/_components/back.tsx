"use client"

import { Button } from "@components/ui/banned-button"
import { TbArrowLeft } from "react-icons/tb"

export function SpatialEscapeHatch() {
  return (
    <div className='fixed top-4 left-4 md:top-6 md:left-6 z-50'>
      <Button
        href='/shop'
        variant='glass'
        size='icon'
        aria-label='Return to Storefront'
        className='rounded-full shadow-lg'
      >
        <TbArrowLeft className='h-5 w-5 md:h-6 md:w-6' />
      </Button>
    </div>
  )
}
