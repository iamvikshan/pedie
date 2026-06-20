import { Suspense } from "react"
import { HeroBanner } from "@components/home/hero-banner"
import { TrustBadges } from "@components/home/trust-badges"
import { PopularCategories } from "@components/home/popular-categories"
import { PopularCategoriesSkeleton } from "@components/skeletons/popular-categories-skeleton"
import { HotDealsServer } from "@components/home/hot-deals-server"
import { CustomerFavoritesServer } from "@components/home/customer-favorites-server"
import { ProductCarouselSkeleton } from "@components/skeletons/product-carousel-skeleton"
import { CategoryShowcaseDynamic } from "@components/home/category-showcase-dynamic"
import { SustainabilitySection } from "@components/home/sustainability-section"
import { ErrorBoundary } from "@components/ui/error-boundary"
import { PediePromise } from "@components/home/pedie-promise"
import { HeroBannerSkeleton } from "@components/skeletons/hero-banner-skeleton"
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
