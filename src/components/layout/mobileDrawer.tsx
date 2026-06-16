'use client'

import { ThemeToggle } from '@components/ui/themeToggle'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@components/ui/button'
import { useState } from 'react'
import {
  TbChevronDown,
  TbFlame,
  TbTool,
  TbArrowsExchange,
  TbArrowRight,
} from 'react-icons/tb'
import { Logo } from '@components/ui/logo'
import { GlassDrawer } from '@components/ui/glassDrawer'
import { UserEntryLink } from '@components/auth/userEntryLink'
import type { CategoryWithChildren, Brand } from '@app-types/product'
import { getCdnUrl } from '@/lib/utils/asset'

type MobileDrawerProps = {
  isOpen: boolean
  onClose: () => void
  categoryTree: CategoryWithChildren[]
  brands: Brand[]
}

export function MobileDrawer({
  isOpen,
  onClose,
  categoryTree,
  brands,
}: MobileDrawerProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={onClose}
      side='bottom' // Slides beautifully up from the base of the viewport
      header={
        <Logo variant='full' textClassName='text-2xl' iconClassName='h-7 w-7' />
      }
      footer={
        <div className='flex items-center justify-between w-full'>
          <UserEntryLink variant='mobile' onClick={onClose} />
          <div className='rounded-full bg-surface-variant p-1 shrink-0'>
            <ThemeToggle />
          </div>
        </div>
      }
    >
      {/* SERVICES & OFFERS BLOCK */}
      <Link
        href='/deals'
        onClick={onClose}
        className='mb-4 flex items-center justify-between rounded-2xl bg-warning/10 p-5 text-warning transition-colors active:bg-warning/20'
      >
        <div className='flex items-center gap-3'>
          <TbFlame className='h-7 w-7' />
          <span className='text-xl font-bold'>Hot Deals</span>
        </div>
        <span className='text-sm font-bold tracking-wide uppercase'>
          Shop &rarr;
        </span>
      </Link>

      {/* Quick Links */}
      <div className='mb-10 grid grid-cols-2 gap-4'>
        <Button
          href='/trade-in'
          onClick={onClose}
          variant='secondary'
          shape='rounded'
          className='!h-auto !bg-surface-variant !border-none hover:!bg-border text-ink py-3.5 justify-center'
          leadingIcon={<TbArrowsExchange className='h-5 w-5 text-info' />}
        >
          Trade In
        </Button>
        <Button
          href='/repairs'
          onClick={onClose}
          variant='secondary'
          shape='rounded'
          className='!h-auto !bg-surface-variant !border-none hover:!bg-border text-ink py-3.5 justify-center'
          leadingIcon={<TbTool className='h-5 w-5 text-warning' />}
        >
          Repairs
        </Button>
      </div>

      {/* Category Accordion */}
      <nav className='mb-12 flex flex-col gap-6'>
        {categoryTree.map(cat => {
          const isExpanded = expandedCategory === cat.id
          const hasChildren = cat.children.length > 0

          return (
            <div key={cat.id} className='flex flex-col'>
              <button
                type='button'
                onClick={() => {
                  if (hasChildren) {
                    setExpandedCategory(isExpanded ? null : cat.id)
                  }
                }}
                className='flex w-full items-center justify-between text-left group'
              >
                {!hasChildren ? (
                  <Link
                    href={`/shop/${cat.slug}`}
                    onClick={onClose}
                    className='text-2xl font-bold text-ink w-full'
                  >
                    {cat.name}
                  </Link>
                ) : (
                  <span
                    className={`text-2xl font-bold transition-colors ${
                      isExpanded
                        ? 'text-primary'
                        : 'text-ink group-hover:text-ink-muted'
                    }`}
                  >
                    {cat.name}
                  </span>
                )}

                {hasChildren && (
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      isExpanded ? 'bg-primary/10' : 'bg-surface-variant'
                    }`}
                  >
                    <TbChevronDown
                      className={`h-5 w-5 transition-transform duration-300 ${
                        isExpanded ? 'rotate-180 text-primary' : 'text-ink'
                      }`}
                    />
                  </div>
                )}
              </button>

              <AnimatePresence>
                {isExpanded && hasChildren && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className='overflow-hidden'
                  >
                    <div className='mt-5 flex flex-col gap-5 pl-5 border-l-2 border-border'>
                      <Link
                        href={`/shop/${cat.slug}`}
                        onClick={onClose}
                        className='text-lg font-bold text-primary'
                      >
                        View All {cat.name}
                      </Link>

                      {cat.children.map(child => (
                        <Link
                          key={child.id}
                          href={`/shop/${child.slug}`}
                          onClick={onClose}
                          className='text-lg font-semibold text-ink-muted active:text-primary'
                        >
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}

        <Button
          href='/shop'
          onClick={onClose}
          variant='premium'
          className='w-full justify-between pl-6 mt-4 group'
        >
          <span className='text-lg font-bold tracking-wide text-surface'>
            Explore All Categories
          </span>
          <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface/20 text-surface backdrop-blur-md transition-colors group-hover:bg-surface/30'>
            <TbArrowRight className='h-6 w-6 transition-transform group-hover:translate-x-1' />
          </div>
        </Button>
      </nav>

      {/* Brands Carousel */}
      {brands.length > 0 && (
        <div className='mb-4'>
          <h3 className='mb-4 text-sm font-bold uppercase tracking-wider text-ink-muted'>
            Top Brands
          </h3>
          <div className='flex gap-4 overflow-x-auto hide-scrollbar pb-2'>
            {brands.map(brand => (
              <Link
                key={brand.slug}
                href={`/shop/brands/${brand.slug}`}
                onClick={onClose}
                className='flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl bg-surface-variant p-3'
              >
                {brand.logo ? (
                  <Image
                    src={getCdnUrl(brand.logo)}
                    alt={brand.name}
                    width={60}
                    height={24}
                    className='object-contain opacity-70'
                  />
                ) : (
                  <span className='text-sm font-bold text-ink-muted'>
                    {brand.name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </GlassDrawer>
  )
}
