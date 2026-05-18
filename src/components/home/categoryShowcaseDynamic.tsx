import { Fragment, Suspense } from 'react'
import { CategoryShowcase } from '@components/home/categoryShowcase'
import { ProductCarouselSkeleton } from '@components/skeletons/productCarouselSkeleton'
import { GradingExplainer } from '@components/home/gradingExplainer'
import { SocialProof } from '@components/home/socialProof'
import { SocialProofSkeleton } from '@components/skeletons/socialProofSkeleton'
import { TechEssentialsTabs } from '@components/home/techEssentialsTabs'
import { getTopLevelCategories } from '@data/categories'
export async function CategoryShowcaseDynamic() {
  const allCategories = await getTopLevelCategories()

  if (!allCategories || allCategories.length === 0) return null

  // 1. The Heavy Hitters (Smartphones, Laptops, Tablets)
  const primaryCategories = allCategories.slice(0, 3)

  // 2. The Grouped Accessories (Audio, Wearables, Cameras, etc.)
  const secondaryCategories = allCategories.slice(3)

  return (
    <>
      {/* MAP 1: The Primary Deep Dives with Pattern Interrupts */}
      {primaryCategories.map((cat, index) => (
        <Fragment key={cat.id}>
          <Suspense fallback={<ProductCarouselSkeleton />}>
            <CategoryShowcase categorySlug={cat.slug} title={cat.name} />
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
          {secondaryCategories.map(cat => (
            // The data-category prop tells the Tabs which child is which
            <div key={cat.id} data-category={cat.slug}>
              <Suspense fallback={<ProductCarouselSkeleton />}>
                <CategoryShowcase categorySlug={cat.slug} title={cat.name} />
              </Suspense>
            </div>
          ))}
        </TechEssentialsTabs>
      )}
    </>
  )
}
