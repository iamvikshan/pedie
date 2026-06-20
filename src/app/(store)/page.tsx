import { Suspense } from "react"
import { HeroBanner } from "@/app/(store)/_components/hero-banner"
import { TrustBadges } from "@/app/(store)/_components/trust-badges"
import { PopularCategories } from "@/app/(store)/_components/popular-categories"
import { PopularCategoriesSkeleton } from "@/app/(store)/_components/popular-categories-skeleton"
import { HotDealsServer } from "@/app/(store)/_components/hot-deals-server"
import { CustomerFavoritesServer } from "@/app/(store)/_components/customer-favorites-server"
import { ProductCarouselSkeleton } from "@/app/(store)/_components/product-carousel-skeleton"
import { CategoryShowcaseDynamic } from "@/app/(store)/_components/category-showcase-dynamic"
import { SustainabilitySection } from "@/app/(store)/_components/sustainability-section"
import { ErrorBoundary } from "@/app/(store)/_components/error-boundary"
import { PediePromise } from "@/app/(store)/_components/pedie-promise"
import { HeroBannerSkeleton } from "@/app/(store)/_components/hero-banner-skeleton"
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
