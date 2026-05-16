import { getTopLevelCategories } from '@data/categories'
import Image from 'next/image'
import Link from 'next/link'
import { TbArrowRight } from 'react-icons/tb'

export const categoryImages: Record<string, string> = {
  smartphones: '/images/categories/smartphones.jpg', // Consider using transparent PNGs for Pedie 2.0!
  laptops: '/images/categories/laptops.jpg',
  tablets: '/images/categories/tablets.jpg',
  audio: '/images/categories/audio.jpg',
  wearables: '/images/categories/wearables.jpg',
  accessories: '/images/categories/accessories.jpg',
  phones: '/images/categories/smartphones.jpg',
  smartwatches: '/images/categories/wearables.jpg',
  gaming: '/images/categories/accessories.jpg',
  cameras: '/images/categories/accessories.jpg',
}

export async function PopularCategories() {
  const categories = await getTopLevelCategories()

  if (!categories || categories.length === 0) {
    return null
  }

  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      {/* 1. THE HEADER ROW (Pedie 2.0 Standard) */}
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <h2 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
          Shop by Category
        </h2>

        {/* Desktop View All */}
        <Link
          href='/shop'
          className='group hidden md:inline-flex items-center justify-center gap-2 rounded-full bg-transparent px-5 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-surface-variant hover:text-primary active:scale-95'
        >
          View All Categories
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        </Link>
      </div>

      {/* 2. THE SCROLLING TILE ROW */}
      <div className='flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x md:gap-6'>
        {categories.map(category => (
          <Link
            key={category.id}
            href={`/collections/${category.slug}`}
            // We use fixed widths to ensure the row scrolls perfectly
            className='group flex w-[100px] shrink-0 snap-start flex-col items-center gap-3 md:w-[130px]'
          >
            {/* The Tile (Pedie 2.0 Physics & Shape) */}
            <div className='relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-border/50 bg-surface-variant/30 shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary/30 group-hover:bg-surface group-hover:shadow-xl group-hover:shadow-primary/5 group-active:scale-[0.96]'>
              {categoryImages[category.slug] ? (
                <CategoryImage
                  src={categoryImages[category.slug]}
                  name={category.name}
                />
              ) : (
                <span className='px-2 text-center text-xs font-bold text-ink-muted opacity-50'>
                  {category.name}
                </span>
              )}
            </div>

            {/* Category Name */}
            <span className='line-clamp-1 text-center text-sm font-bold text-ink transition-colors group-hover:text-primary'>
              {category.name}
            </span>
          </Link>
        ))}
      </div>

      {/* 3. MOBILE ACTION */}
      <Link
        href='/shop'
        className='group mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-border bg-surface text-sm font-bold text-ink transition-all active:scale-95 md:hidden'
      >
        Explore All Categories
        <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
      </Link>
    </section>
  )
}

function CategoryImage({ src, name }: { src: string; name: string }) {
  return (
    <Image
      src={src}
      alt={name}
      fill
      // Changed from object-cover to object-contain with padding.
      // This allows devices to float in the center of the tile!
      className='object-contain p-4 transition-transform duration-500 ease-out group-hover:scale-110'
      sizes='(max-width: 768px) 100px, 130px'
    />
  )
}
