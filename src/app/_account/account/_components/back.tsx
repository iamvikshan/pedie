"use client"

import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { IconArrowLeft } from "@tabler/icons-react"

export function SpatialEscapeHatch() {
  return (
    <div className='fixed top-4 left-4 md:top-6 md:left-6 z-50'>
      <Link
        href='/shop'
        aria-label='Return to Storefront'
        className={cn(
          buttonVariants({ variant: "ghost", shape: "pill", size: "icon" }),
          "shadow-lg bg-background/80 backdrop-blur-md border border-border",
        )}
      >
        <IconArrowLeft className='h-5 w-5 md:h-6 md:w-6' />
      </Link>
    </div>
  )
}
