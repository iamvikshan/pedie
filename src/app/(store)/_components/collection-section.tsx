"use client"

import { useState, useMemo, useCallback } from "react"
import { CatalogCard } from "@/app/(store)/_components/catalog-card"
import { CountdownTimer } from "@/app/(store)/_components/countdown-timer"
import type { PublicVwHomepageCollectionsRow } from "@schemas/supazod"
import { publicVwOfferCardsRowSchema } from "@schemas/supazod"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { IconArrowRight } from "@tabler/icons-react"

type CollectionSectionProps = {
  collection: PublicVwHomepageCollectionsRow
  isFirstCollection?: boolean
}

export function CollectionSection({
  collection,
  isFirstCollection,
}: CollectionSectionProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all")

  const handleCategoryClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const slug = e.currentTarget.getAttribute("data-slug")
      if (slug) {
        setActiveCategory(slug)
      }
    },
    [],
  )

  const items = useMemo(() => {
    if (!collection.items) return []
    try {
      return publicVwOfferCardsRowSchema.array().parse(collection.items)
    } catch (err) {
      console.error(
        `Error parsing items in CollectionSection for ${collection.title}:`,
        err,
      )
      return []
    }
  }, [collection.items, collection.title])

  const distinctCategories = useMemo(() => {
    const categoriesMap = new Map<string, string>()
    items.forEach(item => {
      if (item.category_slug && item.category_name) {
        categoriesMap.set(item.category_slug, item.category_name)
      }
    })
    return [...categoriesMap.entries()].map(([slug, name]) => ({
      slug,
      name,
    }))
  }, [items])

  const filteredItems = useMemo(() => {
    if (activeCategory === "all") return items
    return items.filter(item => item.category_slug === activeCategory)
  }, [items, activeCategory])

  if (items.length === 0) {
    return null
  }

  const shopHref = collection.slug
    ? `/shop?collection=${collection.slug}`
    : "/shop"

  return (
    <section className='w-full py-8 md:py-12 border-b border-border/30 last:border-b-0'>
      <div className='flex flex-col gap-6'>
        {/* Section Header */}
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <div className='flex items-center gap-3'>
            <h2 className='text-2xl font-black tracking-tight text-foreground md:text-3xl'>
              {collection.title}
            </h2>
            {collection.badge_text && (
              <Badge
                variant='destructive'
                className='font-bold uppercase tracking-wider'
              >
                {collection.badge_text}
              </Badge>
            )}
            {/* Derived from ends_at, so it cannot claim a countdown with no
                date to count to — which is what the stored boolean did. */}
            {collection.has_timer && collection.ends_at && (
              <CountdownTimer endsAt={collection.ends_at} />
            )}
          </div>

          <Link
            href={shopHref}
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "group !px-2 text-primary hover:text-primary gap-1",
            )}
          >
            View All
            <IconArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
          </Link>
        </div>

        {/* The rail contract calls this `subtitle`; it is the line under the
            collection title, not the collection's own description field. */}
        {collection.subtitle && (
          <p className='text-sm text-muted-foreground -mt-3 max-w-2xl'>
            {collection.subtitle}
          </p>
        )}

        {/* Category Filter Pills */}
        {distinctCategories.length > 0 && (
          <div className='flex flex-wrap gap-2 overflow-x-auto hide-scrollbar py-1'>
            <Button
              variant={activeCategory === "all" ? "default" : "secondary"}
              size='sm'
              data-slug='all'
              onClick={handleCategoryClick}
              className='rounded-full'
            >
              All
            </Button>
            {distinctCategories.map(cat => (
              <Button
                key={cat.slug}
                variant={activeCategory === cat.slug ? "default" : "secondary"}
                size='sm'
                data-slug={cat.slug}
                onClick={handleCategoryClick}
                className='rounded-full'
              >
                {cat.name}
              </Button>
            ))}
          </div>
        )}

        {/* Grid/List */}
        <div className='grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6'>
          {filteredItems.map((item, index) => (
            <CatalogCard
              key={item.product_id}
              row={item}
              priority={!!isFirstCollection && index < 4}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
