import { getStorefrontCategories } from "@lib/data/categories"
import Image from "next/image"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { IconArrowRight } from "@tabler/icons-react"
import { PublicCategoriesRow } from "@schemas/supazod"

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
      {/* 1. THE HEADER ROW */}
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <h2 className='text-3xl font-extrabold tracking-tight text-foreground md:text-4xl'>
          Shop by Category
        </h2>

        {/* Desktop View All */}
        <Link
          href='/shop'
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "hidden md:inline-flex text-sm font-bold hover:text-primary gap-1 group",
          )}
        >
          View All Categories
          <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
        </Link>
      </div>

      {/* 2. THE SCROLLING TILE ROW */}
      <div className='flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x md:gap-6'>
        {categories.map((category: PublicCategoriesRow) => (
          <Link
            key={category.id}
            href={`/shop/${category.slug}`}
            className='group flex w-20 shrink-0 snap-start flex-col items-center gap-2 md:w-24'
          >
            <div className='relative flex h-16 w-16 md:h-20 md:w-20 items-center justify-center overflow-hidden rounded-2xl bg-card/80 backdrop-blur-sm border border-border shadow-xs transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary/30 group-hover:bg-card group-hover:shadow-xl group-hover:shadow-primary/5 group-active:scale-[0.96]'>
              {category.image ? (
                <CategoryImage src={category.image} name={category.name} />
              ) : (
                <span className='px-1 text-center text-[10px] font-bold text-muted-foreground opacity-50'>
                  {category.name}
                </span>
              )}
            </div>

            <span className='line-clamp-1 text-center text-xs font-bold text-foreground transition-colors group-hover:text-primary md:text-sm'>
              {category.name}
            </span>
          </Link>
        ))}
      </div>

      {/* 3. MOBILE ACTION */}
      <Link
        href='/shop'
        className={cn(
          buttonVariants({ variant: "secondary" }),
          "w-full mt-2 md:hidden flex items-center justify-center gap-1 group",
        )}
      >
        Explore All Categories
        <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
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
      className='rounded-2xl object-contain p-2.5 transition-transform duration-500 ease-out group-hover:scale-110'
      sizes='(max-width: 768px) 64px, 80px'
    />
  )
}
