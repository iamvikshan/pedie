import { Suspense } from 'react'
import { HeroBanner } from '@components/home/heroBanner'
import { TrustBadges } from '@components/home/trustBadges'
import { PopularCategories } from '@components/home/popularCategories'
import { PopularCategoriesSkeleton } from '@components/skeletons/popularCategoriesSkeleton'
import { HotDealsServer } from '@components/home/hotDealsServer'
import { CustomerFavoritesServer } from '@components/home/customerFavoritesServer'
import { ProductCarouselSkeleton } from '@components/skeletons/productCarouselSkeleton'
import { CategoryShowcaseDynamic } from '@components/home/categoryShowcaseDynamic'
import { SustainabilitySection } from '@components/home/sustainabilitySection'
import { ErrorBoundary } from '@components/ui/errorBoundary'
import { PediePromise } from '@components/home/pediePromise'
import { HeroBannerSkeleton } from '@components/skeletons/heroBannerSkeleton'
export default function Home() {
  return (
    <div className='flex flex-col gap-8 md:gap-12'>
      <h1 className='sr-only'>
        Pedie | Quality Premium Electronics at Unbeatable Prices
      </h1>
      {/* 1. The Hook & Trust */}
      <section className='flex flex-col gap-3'>
        <ErrorBoundary>
          <Suspense fallback={<HeroBannerSkeleton />}>
            <HeroBanner />
          </Suspense>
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
        <Suspense fallback={<ProductCarouselSkeleton />}>
          <HotDealsServer />
        </Suspense>
      </ErrorBoundary>

      {/* 4. Social Proof */}
      <ErrorBoundary>
        <Suspense fallback={<ProductCarouselSkeleton />}>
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
