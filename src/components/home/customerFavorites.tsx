'use client'

import type { ProductFamily } from '@app-types/product'
import { CatalogCarousel } from '@/components/catalog/catalogCarousel'
import { fadeInUp, staggerContainer } from '@lib/motion'
import { motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'

import { Section } from '@components/ui/section'

type CustomerFavoritesProps = {
  families: ProductFamily[]
}

export function CustomerFavorites({ families }: CustomerFavoritesProps) {
  const [activeTab, setActiveTab] = useState('all')
  const scrollRef = useRef<HTMLDivElement>(null)

  const tabs = useMemo(() => {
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
      ([slug, name]) => ({ id: slug, label: name })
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

  // 1. We extract the Tabs UI to pass into the Section's headerContent slot
  const SegmentedControl = (
    <div
      className='inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border/50 bg-surface-variant/50 p-1.5 shadow-inner hide-scrollbar'
      role='tablist'
    >
      {tabs.map(tab => (
        <button
          key={tab.id}
          role='tab'
          aria-selected={activeTab === tab.id}
          onClick={() => {
            handleTabChange(tab.id)
          }}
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
  )

  return (
    <motion.div
      variants={fadeInUp}
      initial='hidden'
      whileInView='visible'
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      <Section
        title='Customer Favorites'
        actionLink='/shop'
        actionLabel='View All'
        headerContent={SegmentedControl}
      >
        {filtered.length > 0 ? (
          <motion.div
            key={activeTab}
            initial='hidden'
            animate='visible'
            variants={staggerContainer}
          >
            <CatalogCarousel ref={scrollRef} items={filtered} />
          </motion.div>
        ) : (
          <div className='flex h-64 w-full items-center justify-center rounded-3xl border border-dashed border-border bg-surface-variant/30 mt-4'>
            <p className='text-sm font-bold text-ink-muted'>
              No items found in this category.
            </p>
          </div>
        )}
      </Section>
    </motion.div>
  )
}
