import { Fragment, Suspense } from "react"
import { CategoryShowcase } from "@/app/(store)/_components/category-showcase"
import { CategoryScroller } from "@/app/(store)/_components/category-scroller"
import { ProductCarouselSkeleton } from "@/app/(store)/_components/product-carousel-skeleton"
import { GradingExplainer } from "@/app/(store)/_components/grading-explainer"
import { SocialProof } from "@/app/(store)/_components/social-proof"
import { SocialProofSkeleton } from "@/app/(store)/_components/social-proof-skeleton"
import { TechEssentialsTabs } from "@/app/(store)/_components/tech-essentials-tabs"
import { getStorefrontCategories } from "@/lib/data/categories"
import { PublicCategoriesRow } from "@app-types/supazod"

export async function CategoryShowcaseDynamic() {
  const allCategories = await getStorefrontCategories()
  const topLevelCategories = allCategories.filter(
    (c: PublicCategoriesRow) => !c.parent_id,
  )

  if (topLevelCategories.length === 0) return null

  // 1. The Heavy Hitters (Smartphones, Laptops, Tablets)
  const PRIMARY_CATS = topLevelCategories.slice(0, 3)

  // 2. The Grouped Accessories (Audio, Wearables, Cameras, etc.)
  const secondaryCategories = topLevelCategories.slice(3)

  return (
    <>
      {/* MAP 1: The Primary Deep Dives with Pattern Interrupts */}
      {PRIMARY_CATS.map((cat: PublicCategoriesRow, index: number) => (
        <Fragment key={cat.id}>
          <Suspense fallback={<ProductCarouselSkeleton />}>
            {/* Primary categories get the FULL Section layout */}
            <CategoryShowcase category_slug={cat.slug} title={cat.name} />
          </Suspense>

          {/* Interrupt 1: Grading Explainer after Laptops (Index 1) */}
          {index === 1 && <GradingExplainer />}

          {/* Interrupt 2: Real Social Proof after Tablets (Index 2) */}
          {index === 2 && (
            <Suspense fallback={<SocialProofSkeleton />}>
              <SocialProof />
            </Suspense>
          )}
        </Fragment>
      ))}

      {/* MAP 2: The Merged "Essentials" Block to save vertical space */}
      {secondaryCategories.length > 0 && (
        <TechEssentialsTabs categories={secondaryCategories}>
          {secondaryCategories.map((cat: PublicCategoriesRow) => (
            <div key={cat.id} data-category={cat.slug}>
              <Suspense fallback={<ProductCarouselSkeleton />}>
                {/* Secondary categories use the HEADLESS scroller */}
                <CategoryScroller category_slug={cat.slug} />
              </Suspense>
            </div>
          ))}
        </TechEssentialsTabs>
      )}
    </>
  )
}
