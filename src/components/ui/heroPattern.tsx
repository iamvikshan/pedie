import React from 'react'

export function HeroPattern() {
  return (
    <>
      <div className='absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:24px_24px] z-0 pointer-events-none' />

      <div className='absolute -top-32 -right-32 w-96 h-96 bg-primary/20 rounded-full blur-[80px] z-0 pointer-events-none' />

      <div className='absolute inset-0 bg-gradient-to-t from-dark-base via-dark-base/80 to-transparent z-10 pointer-events-none' />
    </>
  )
}
