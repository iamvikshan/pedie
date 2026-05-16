'use client'

import type { ProductFamily } from '@app-types/product'
import { ProductFamilyCard } from '@/components/catalog/productFamilyCard'
import { fadeInUp, staggerContainer, staggerItem } from '@lib/motion'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import { TbArrowRight } from 'react-icons/tb'

interface CustomerFavoritesProps {
  families: ProductFamily[]
}

export function CustomerFavorites({ families }: CustomerFavoritesProps) {
  const [activeTab, setActiveTab] = useState('all')
  const scrollRef = useRef<HTMLDivElement>(null)

  const tabs = useMemo(() => {
    // Renamed "All Devices" to just "All" to keep the pills perfectly compact
    const defaultTabs = [{ id: 'all', label: 'All' }]
    const categoryMap = new Map<string, string>()

    families.forEach(f => {
      if (f.product?.category?.slug && f.product?.category?.name) {
        if (!categoryMap.has(f.product.category.slug)) {
          categoryMap.set(f.product.category.slug, f.product.category.name)
        }
      }
    })

    const dynamicTabs = Array.from(categoryMap.entries()).map(
      ([slug, name]) => ({
        id: slug,
        label: name,
      })
    )

    return [...defaultTabs, ...dynamicTabs]
  }, [families])

  const handleTabChange = (id: string) => {
    setActiveTab(id)
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: 0, behavior: 'smooth' })
    }
  }

  const filtered = families.filter(
    f =>
      f.product &&
      (activeTab === 'all' || f.product.category?.slug === activeTab)
  )

  return (
    <motion.section
      className='w-full pedie-container py-16'
      variants={fadeInUp}
      initial='hidden'
      whileInView='visible'
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      {/* 1. THE HEADER ROW */}
      <div className='mb-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between'>
        {/* Left Side: Title + Segmented Control */}
        <div className='flex flex-col items-start gap-5 xl:flex-row xl:items-center xl:gap-8'>
          <h2 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            Customer Favorites
          </h2>

          {/* Pedie 2.0 Segmented Control (The Tabs) */}
          <div
            className='inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border/50 bg-surface-variant/50 p-1.5 shadow-inner hide-scrollbar'
            role='tablist'
            aria-label='Filter by category'
          >
            {tabs.map(tab => (
              <button
                key={tab.id}
                role='tab'
                aria-selected={activeTab === tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`relative shrink-0 rounded-full px-5 py-1.5 text-sm font-bold transition-all duration-300 ${
                  activeTab === tab.id
                    ? 'text-surface'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {activeTab === tab.id && (
                  <motion.span
                    layoutId='activeTabCustomerFavorites'
                    className='absolute inset-0 rounded-full bg-ink shadow-md'
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <span className='relative z-10'>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Side: View All Action */}
        {/* Reusing our Button primitive DNA: ghost variant + icon size + hover physics */}
        <Link
          href='/shop'
          className='group hidden md:inline-flex items-center justify-center gap-2 rounded-full bg-transparent px-5 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-surface-variant hover:text-primary active:scale-95'
        >
          View All
          <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
        </Link>
      </div>

      {/* 2. THE GRID */}
      {filtered.length > 0 ? (
        <motion.div
          key={activeTab}
          ref={scrollRef}
          className='flex gap-5 overflow-x-auto pb-8 pt-2 hide-scrollbar snap-x'
          initial='hidden'
          animate='visible'
          variants={staggerContainer}
        >
          {filtered.map(family => (
            <motion.div
              key={family.product.id}
              // The fixed widths and flex layout ensure the BaseCard stretches perfectly
              className='flex w-[220px] shrink-0 snap-start md:w-[260px]'
              variants={staggerItem}
            >
              <ProductFamilyCard family={family} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className='flex h-64 w-full items-center justify-center rounded-3xl border border-dashed border-border bg-surface-variant/30'>
          <p className='text-sm font-bold text-ink-muted'>
            No items found in this category.
          </p>
        </div>
      )}

      {/* Mobile-only View All Button */}
      <Link
        href='/shop'
        className='group mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-border bg-surface text-sm font-bold text-ink transition-all active:scale-95 md:hidden'
      >
        Explore All Favorites
        <TbArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-1' />
      </Link>
    </motion.section>
  )
}
