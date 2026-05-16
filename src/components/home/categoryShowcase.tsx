import { ProductFamilyCard } from '@/components/catalog/productFamilyCard'
import { getCategoryBySlug } from '@data/categories'
import { getProductFamiliesByCategory } from '@data/products'
import Link from 'next/link'
import { TbArrowRight } from 'react-icons/tb'
import { CategoryShowcaseWrapper } from './categoryShowcaseWrapper'

interface CategoryShowcaseProps {
  categorySlug: string
  title: string
}

export async function CategoryShowcase({
  categorySlug,
  title,
}: CategoryShowcaseProps) {
  // Data Fetching remains purely server-side
  const [category, families] = await Promise.all([
    getCategoryBySlug(categorySlug),
    getProductFamiliesByCategory(categorySlug, 8),
  ])

  if (!category || !families || families.length === 0) return null

  return (
    <CategoryShowcaseWrapper>
      <div className='w-full pedie-container py-12 md:py-16'>
        {/* 1. THE HEADER ROW (Pedie 2.0 Standard) */}
        <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
          <h2 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            {title}
          </h2>

          {/* Desktop 'View All' Ghost Button */}
          <Link
            href={`/collections/${category.slug}`}
            className='group hidden md:inline-flex items-center justify-center gap-2 rounded-full bg-transparent px-5 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-surface-variant hover:text-primary active:scale-95'
          >
            View All
            <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
          </Link>
        </div>

        {/* 2. THE SCROLLING GRID (Pedie 2.0 Standard) */}
        {/* Same layout as Customer Favorites: flex gap-5 snap-x */}
        <div className='flex gap-5 overflow-x-auto pb-8 pt-2 hide-scrollbar snap-x'>
          {families.map(family => (
            <div
              key={family.product.id}
              // CRITICAL FIX: The wrapper must be flex and have the set widths so BaseCard stretches!
              className='flex w-[220px] shrink-0 snap-start md:w-[260px]'
            >
              <ProductFamilyCard family={family} />
            </div>
          ))}
        </div>

        {/* 3. MOBILE ACTION (Pedie 2.0 Standard) */}
        {/* Reusing the heavy border style for massive thumb targets */}
        <Link
          href={`/collections/${category.slug}`}
          className='group mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-border bg-surface text-sm font-bold text-ink transition-all active:scale-95 md:hidden'
        >
          Explore {title}
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        </Link>
      </div>
    </CategoryShowcaseWrapper>
  )
}
