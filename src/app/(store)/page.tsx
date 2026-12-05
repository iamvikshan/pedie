import { Suspense } from "react"
import { HeroBanner } from "@/app/(store)/_components/hero-banner"
import { TrustBadges } from "@/app/(store)/_components/trust-badges"
import { PopularCategories } from "@/app/(store)/_components/popular-categories"
import { PopularCategoriesSkeleton } from "@/app/(store)/_components/popular-categories-skeleton"
import { SustainabilitySection } from "@/app/(store)/_components/sustainability-section"
import { ErrorBoundary } from "@components/particles/error-boundary"
import { PediePromise } from "@/app/(store)/_components/pedie-promise"
import { HeroBannerSkeleton } from "@/app/(store)/_components/hero-banner-skeleton"
import { getHomepageCollections } from "@data/collections"
import { CollectionRailSection } from "@/app/(store)/_components/collection-rail-section"
import { GradingExplainer } from "@/app/(store)/_components/grading-explainer"
import { SocialProof } from "@/app/(store)/_components/social-proof"
import { SocialProofSkeleton } from "@/app/(store)/_components/social-proof-skeleton"

export default async function Home() {
  const collections = await getHomepageCollections()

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

      {/* 3 & 4. Dynamic Collections from Database */}
      {collections.map((collection, index) => (
        <ErrorBoundary key={collection.collection_id}>
          <CollectionRailSection
            collection={collection}
            priority={index === 0}
          />
        </ErrorBoundary>
      ))}

      {/* The Pattern Interrupt: The Pedie Promise Bento Box */}
      <ErrorBoundary>
        <PediePromise />
      </ErrorBoundary>

      {/* 5. Trust & Quality Explainer */}
      <ErrorBoundary>
        <GradingExplainer />
      </ErrorBoundary>

      {/* 6. Social Proof */}
      <ErrorBoundary>
        <Suspense fallback={<SocialProofSkeleton />}>
          <SocialProof />
        </Suspense>
      </ErrorBoundary>

      {/* 7. Brand Mission */}
      <ErrorBoundary>
        <SustainabilitySection />
      </ErrorBoundary>
    </div>
  )
}
