import { Suspense } from 'react'
import { HeroBanner } from '@components/home/heroBanner'
import { TrustBadges } from '@components/home/trustBadges'
import { PopularCategories } from '@components/home/popularCategories'
import { PopularCategoriesSkeleton } from '@components/home/popularCategoriesSkeleton'
import { HotDealsServer } from '@components/home/hotDealsServer'
import { HotDealsSkeleton } from '@components/home/hotDealsSkeleton'
import { CustomerFavoritesServer } from '@components/home/customerFavoritesServer'
import { CustomerFavoritesSkeleton } from '@components/home/customerFavoritesSkeleton'
import { CategoryShowcaseDynamic } from '@components/home/categoryShowcaseDynamic'
import { SustainabilitySection } from '@components/home/sustainabilitySection'
import { ErrorBoundary } from '@components/ui/errorBoundary'
import { PediePromise } from '@components/home/pediePromise'

export default function Home() {
  return (
    <div className='flex flex-col gap-8 md:gap-12 pb-12'>
      {/* 1. The Hook & Trust */}
      <section className='flex flex-col gap-3'>
        {' '}
        {/* Tightened gap! */}
        <ErrorBoundary>
          <HeroBanner />
        </ErrorBoundary>
        <ErrorBoundary>
          <TrustBadges />
        </ErrorBoundary>
      </section>

      {/* 2. Navigation */}
      <ErrorBoundary>
        <Suspense fallback={<PopularCategoriesSkeleton />}>
          <PopularCategories />
        </Suspense>
      </ErrorBoundary>

      {/* 3. Urgency & Value (MOVED UP) */}
      <ErrorBoundary>
        <Suspense fallback={<HotDealsSkeleton />}>
          <HotDealsServer />
        </Suspense>
      </ErrorBoundary>

      {/* 4. Social Proof */}
      <ErrorBoundary>
        <Suspense fallback={<CustomerFavoritesSkeleton />}>
          <CustomerFavoritesServer />
        </Suspense>
      </ErrorBoundary>

      {/* The Pattern Interrupt: The Pedie Promise Bento Box */}
      <ErrorBoundary>
        <PediePromise />
      </ErrorBoundary>

      {/* 5. Deep Dive Exploration */}
      <ErrorBoundary>
        <CategoryShowcaseDynamic />
      </ErrorBoundary>

      {/* 6. Brand Mission */}
      <ErrorBoundary>
        <SustainabilitySection />
      </ErrorBoundary>
    </div>
  )
}
