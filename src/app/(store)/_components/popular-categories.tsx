import { getStorefrontCategories } from "@lib/data/categories"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@components/ui/button"
import { TbArrowRight } from "react-icons/tb"
import { getCdnUrl } from "@/lib/utils/asset"
import { PublicCategoriesRow } from "@app-types/supazod"

export async function PopularCategories() {
  const allCategories = await getStorefrontCategories()
  const categories = allCategories.filter(
    (c: PublicCategoriesRow) => !c.parent_id,
  )

  if (categories.length === 0) {
    return null
  }

  return (
    <section className='w-full pedie-container'>
      {/* 1. THE HEADER ROW (Pedie 2.0 Standard) */}
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <h2 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
          Shop by Category
        </h2>

        {/* Desktop View All */}
        <Button
          href='/shop'
          variant='ghost'
          size='sm'
          className='hidden md:inline-flex text-sm font-bold hover:text-primary'
          trailingIcon={
            <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
          }
        >
          View All Categories
        </Button>
      </div>

      {/* 2. THE SCROLLING TILE ROW */}
      <div className='flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x md:gap-6'>
        {categories.map((category: PublicCategoriesRow) => (
          <Link
            key={category.id}
            href={`/shop/${category.slug}`}
            className='group flex w-20 shrink-0 snap-start flex-col items-center gap-2 md:w-24'
          >
            {/* The Tile (Pedie 2.0 Physics & Shape) */}
            <div className='glass relative flex h-16 w-16 md:h-20 md:w-20 items-center justify-center overflow-hidden rounded-2xl shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary/30 group-hover:bg-surface group-hover:shadow-xl group-hover:shadow-primary/5 group-active:scale-[0.96]'>
              {category.image ? (
                <CategoryImage src={category.image} name={category.name} />
              ) : (
                <span className='px-1 text-center text-[10px] font-bold text-ink-muted opacity-50'>
                  {category.name}
                </span>
              )}
            </div>

            {/* Category Name */}
            <span className='line-clamp-1 text-center text-xs font-bold text-ink transition-colors group-hover:text-primary md:text-sm'>
              {category.name}
            </span>
          </Link>
        ))}
      </div>

      {/* 3. MOBILE ACTION */}
      <Button
        href='/shop'
        variant='secondary'
        size='md'
        className='w-full mt-2 md:hidden'
        trailingIcon={
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        }
      >
        Explore All Categories
      </Button>
    </section>
  )
}

function CategoryImage({ src, name }: { src: string; name: string }) {
  return (
    <Image
      src={getCdnUrl(src)}
      alt={name}
      fill
      className='rounded-2xl object-contain p-2.5 transition-transform duration-500 ease-out group-hover:scale-110'
      sizes='(max-width: 768px) 64px, 80px'
    />
  )
}
