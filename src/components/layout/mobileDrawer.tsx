'use client'

import { useAuth } from '@components/auth/authProvider'
import { ThemeToggle } from '@components/ui/themeToggle'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import {
  TbChevronDown,
  TbFlame,
  TbTool,
  TbArrowsExchange,
  TbUser,
  TbArrowRight,
} from 'react-icons/tb'
import { Logo } from '@components/ui/logo'
import { GlassDrawer } from '@components/ui/glassDrawer'
import type { CategoryWithChildren, Brand } from '@app-types/product'

interface MobileDrawerProps {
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
  const { user, loading, profile } = useAuth()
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
          {loading ? (
            <div className='h-12 w-32 animate-pulse rounded-full bg-surface-variant' />
          ) : user ? (
            <Link
              href='/account'
              onClick={onClose}
              className='flex items-center gap-3 text-lg font-bold text-ink'
            >
              <div className='flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <TbUser className='h-6 w-6' />
              </div>
              {profile?.full_name ||
                (user.user_metadata?.first_name && user.user_metadata?.last_name
                  ? `${user.user_metadata.first_name} ${user.user_metadata.last_name}`
                  : user.user_metadata?.full_name) ||
                'Account'}
            </Link>
          ) : (
            <Link
              href='/auth'
              onClick={onClose}
              className='flex items-center gap-3 text-lg font-bold text-ink'
            >
              <div className='flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant'>
                <TbUser className='h-6 w-6' />
              </div>
              Sign In
            </Link>
          )}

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
        <Link
          href='/trade-in'
          onClick={onClose}
          className='flex items-center justify-center gap-2 rounded-xl bg-surface-variant py-3.5 text-sm font-bold text-ink transition-colors hover:bg-border'
        >
          <TbArrowsExchange className='h-5 w-5 text-info' /> Trade In
        </Link>
        <Link
          href='/repairs'
          onClick={onClose}
          className='flex items-center justify-center gap-2 rounded-xl bg-surface-variant py-3.5 text-sm font-bold text-ink transition-colors hover:bg-border'
        >
          <TbTool className='h-5 w-5 text-warning' /> Repairs
        </Link>
      </div>

      {/* Category Accordion */}
      <nav className='mb-12 flex flex-col gap-6'>
        {categoryTree.map(cat => {
          const isExpanded = expandedCategory === cat.id
          const hasChildren = cat.children && cat.children.length > 0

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

                      {cat.children!.map(child => (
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

        {/* Escape Hatch */}
        <Link
          href='/shop'
          onClick={onClose}
          className='group mt-4 flex w-full items-center justify-between rounded-2xl bg-primary p-1.5 pl-6 shadow-lg shadow-primary/20 transition-all active:scale-95'
        >
          <span className='text-lg font-bold tracking-wide text-surface'>
            Explore All Categories
          </span>
          <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface/20 text-surface backdrop-blur-md transition-colors group-hover:bg-surface/30'>
            <TbArrowRight className='h-6 w-6 transition-transform group-hover:translate-x-1' />
          </div>
        </Link>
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
                    src={brand.logo}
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
