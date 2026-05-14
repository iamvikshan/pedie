import Link from 'next/link'
import { TbFlame } from 'react-icons/tb'
import { CategoryNav } from './categoryNav'
import { MobileMenuTrigger, MobileMenuRoot } from './mobileMenuController'
import { SearchBar } from './searchBar'
import { HeaderScrollWrapper } from './headerScrollWrapper'
import { HeaderActions } from './headerActions'

import { Category, CategoryWithChildren } from '@app-types/product'
import type { Brand } from '@lib/data/brands'

export function Header({
  categories = [],
  categoryTree = [],
  brands = [],
}: {
  categories?: Category[]
  categoryTree?: CategoryWithChildren[]
  brands?: Brand[]
}) {
  return (
    <HeaderScrollWrapper>
      {/* Row 1: Logo + Search + Icons */}
      <div className='w-full pedie-container flex h-16 items-center gap-4'>
        <MobileMenuTrigger />

        {/* Logo (Server) */}
        <Link
          href='/'
          className='shrink-0 text-2xl font-bold tracking-tight text-primary transition-transform hover:scale-[1.02] active:scale-95'
        >
          pedie
        </Link>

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
          {/* Deals (Server) */}
          <Link
            href='/deals'
            className='flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold text-warning transition-colors hover:bg-warning/10'
          >
            <TbFlame className='h-[18px] w-[18px]' />
            Deals
          </Link>

          {/* Category Nav (Client) */}
          {/* The flex-1 overflow-hidden wrapper ensures the nav doesn't blow out the container */}
          <div className='flex-1 overflow-hidden'>
            <CategoryNav categories={categories} categoryTree={categoryTree} />
          </div>
        </div>
      </nav>
      <MobileMenuRoot categoryTree={categoryTree} brands={brands} />{' '}
    </HeaderScrollWrapper>
  )
}
