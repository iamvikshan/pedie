import Link from 'next/link'
import { Suspense } from 'react'
import { TbFlame } from 'react-icons/tb'
import { MobileMenuTrigger } from './mobileMenuController'
import { SearchBar } from './searchBar'
import { HeaderScrollWrapper } from './headerScroll'
import { HeaderActions } from './headerActions'
import { Logo } from '@components/ui/logo'

// Pedie 2.0 Streaming Architecture Imports
import { CategoryNavServer } from './categoryNavServer'
import { CategoryNavSkeleton } from '../skeletons/categoryNavSkeleton'
import { MobileMenuServer } from './mobileMenuServer'

export function Header() {
  return (
    <HeaderScrollWrapper>
      {/* Row 1: Logo + Search + Icons (Renders Instantly) */}
      <div className='w-full pedie-container flex h-16 items-center gap-4'>
        <MobileMenuTrigger />

        <Logo variant='full' />

        {/* Search — desktop expanded */}
        <div className='hidden flex-1 justify-center lg:flex'>
          <div className='w-full max-w-lg'>
            <SearchBar />
          </div>
        </div>

        {/* Search — mobile expanded */}
        <div className='flex-1 lg:hidden'>
          <SearchBar defaultExpanded />
        </div>

        {/* Right Actions Island */}
        <HeaderActions />
      </div>

      {/* Row 2: Deals + Category Nav (desktop only) */}
      <nav className='hidden lg:block'>
        <div className='w-full pedie-container flex h-12 items-center gap-4 xl:gap-6'>
          {/* Deals */}
          <Link
            href='/deals'
            className='flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold text-warning transition-colors hover:bg-warning/10'
          >
            <TbFlame className='h-[18px] w-[18px]' />
            Deals
          </Link>

          {/* Category Nav — Streaming Boundary */}
          {/* The flex-1 overflow-hidden wrapper ensures the nav doesn't blow out the container */}
          <div className='flex-1 overflow-hidden'>
            <Suspense fallback={<CategoryNavSkeleton />}>
              <CategoryNavServer />
            </Suspense>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer Data Provider — Hidden Streaming Boundary */}
      {/* Fallback is null so it stays completely invisible until the user clicks the hamburger icon */}
      <Suspense fallback={null}>
        <MobileMenuServer />
      </Suspense>
    </HeaderScrollWrapper>
  )
}
