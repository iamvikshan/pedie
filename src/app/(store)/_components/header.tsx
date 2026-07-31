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
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"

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
            className={cn(
              buttonVariants({ variant: "ghost" }),
              // Brand tone on top of the primitive; the hover surface is the
              // primitive's own, so this anchor now behaves like every other
              // control instead of inventing a third hover language.
              "shrink-0 rounded-full font-bold text-warning hover:text-warning",
            )}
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

          {/* RIGHT ANCHOR: Shop All. It genuinely mirrors Deals now — both are
              the ghost Button; before, the comment claimed that while the two
              used different hover backgrounds. */}
          <Link
            href='/shop'
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "shrink-0 rounded-full font-bold",
            )}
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
