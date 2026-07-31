import Link from "next/link"
import { Suspense } from "react"
import { IconFlame, IconShoppingBag } from "@tabler/icons-react"
import { MobileMenuTrigger } from "./mobile-menu-controller"
import { SearchBar } from "./search-bar"
import { HeaderScrollWrapper } from "./header-scroll"
import { HeaderActions } from "./header-actions"
import { Logo } from "@components/ui/logo"

import { CategoryNavServer } from "./category-nav-server"
import { CategoryNavSkeleton } from "./category-nav-skeleton"
import { MobileMenuServer } from "./mobile-menu-server"

export function Header({ itemCount }: { itemCount: number }) {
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
        <HeaderActions itemCount={itemCount} />
      </div>

      {/* Row 2: Deals + Category Nav + Shop All (desktop only) */}
      <nav className='hidden lg:block'>
        <div className='w-full pedie-container flex h-12 items-center justify-between gap-4 xl:gap-6'>
          {/* LEFT ANCHOR: Deals */}
          <Link
            href='/shop/collection/hot-deals'
            className='flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold text-warning transition-colors hover:bg-warning/10'
          >
            <IconFlame className='h-[18px] w-[18px]' />
            Deals
          </Link>

          {/* CENTER TRACK: Category Nav — Streaming Boundary */}
          <div className='flex-1 overflow-hidden flex justify-start'>
            <Suspense fallback={<CategoryNavSkeleton />}>
              <CategoryNavServer />
            </Suspense>
          </div>

          {/* RIGHT ANCHOR: Shop All (Mirrors the Deals button styling but neutral) */}
          <Link
            href='/shop'
            className='flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold text-foreground transition-colors hover:bg-muted hover:text-primary'
          >
            <IconShoppingBag className='h-[18px] w-[18px]' />
            Shop All
          </Link>
        </div>
      </nav>

      {/* Mobile Drawer Data Provider — Hidden Streaming Boundary */}
      <Suspense fallback={null}>
        <MobileMenuServer />
      </Suspense>
    </HeaderScrollWrapper>
  )
}
