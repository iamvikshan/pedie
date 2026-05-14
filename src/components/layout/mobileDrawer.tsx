'use client'

import { useAuth } from '@components/auth/authProvider'
import { ThemeToggle } from '@components/ui/themeToggle'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom' // <-- Imported createPortal
import {
  TbChevronDown,
  TbFlame,
  TbTool,
  TbArrowsExchange,
  TbUser,
  TbX,
} from 'react-icons/tb'
import type { CategoryWithChildren } from '@app-types/product'
import type { Brand } from '@lib/data/brands'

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

  // Prevent background scrolling when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  // Since this is dynamically loaded with SSR: false, we can safely check for document
  if (typeof document === 'undefined') return null

  // Teleport the drawer to the <body> so it escapes the Header's transform!
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className='fixed inset-0 z-[100] flex flex-col bg-background lg:hidden'
        >
          {/* Top Header */}
          <div className='flex items-center justify-between border-b border-border p-5'>
            <Link
              href='/'
              className='text-2xl font-bold tracking-tight text-primary'
              onClick={onClose}
            >
              pedie
            </Link>
            <button
              onClick={onClose}
              className='flex h-10 w-10 items-center justify-center rounded-full bg-surface-variant text-ink transition-colors hover:bg-border'
              aria-label='Close Menu'
            >
              <TbX className='h-6 w-6' />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className='flex-1 overflow-y-auto px-6 py-8 hide-scrollbar'>
            {/* Massive Deals CTA */}
            <Link
              href='/deals'
              onClick={onClose}
              className='mb-10 flex items-center justify-between rounded-2xl bg-warning/10 p-5 text-warning transition-colors active:bg-warning/20'
            >
              <div className='flex items-center gap-3'>
                <TbFlame className='h-7 w-7' />
                <span className='text-xl font-bold'>Hot Deals</span>
              </div>
              <span className='text-sm font-bold tracking-wide uppercase'>
                Shop &rarr;
              </span>
            </Link>

            {/* Framer Motion Accordion */}
            <nav className='mb-12 flex flex-col gap-6'>
              {' '}
              {categoryTree.map(cat => {
                const isExpanded = expandedCategory === cat.id
                const hasChildren = cat.children && cat.children.length > 0

                return (
                  <div key={cat.id} className='flex flex-col'>
                    <button
                      onClick={() => {
                        if (hasChildren) {
                          setExpandedCategory(isExpanded ? null : cat.id)
                        }
                      }}
                      className='flex w-full items-center justify-between text-left group'
                    >
                      {!hasChildren ? (
                        <Link
                          href={`/collections/${cat.slug}`}
                          onClick={onClose}
                          className='text-2xl font-bold text-ink w-full'
                        >
                          {cat.name}
                        </Link>
                      ) : (
                        <span
                          className={`text-2xl font-bold transition-colors ${isExpanded ? 'text-primary' : 'text-ink group-hover:text-ink-muted'}`}
                        >
                          {cat.name}
                        </span>
                      )}

                      {hasChildren && (
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${isExpanded ? 'bg-primary/10' : 'bg-surface-variant'}`}
                        >
                          <TbChevronDown
                            className={`h-5 w-5 transition-transform duration-300 ${
                              isExpanded
                                ? 'rotate-180 text-primary'
                                : 'text-ink'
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
                              href={`/collections/${cat.slug}`}
                              onClick={onClose}
                              className='text-lg font-bold text-primary'
                            >
                              View All {cat.name}
                            </Link>

                            {cat.children!.map(child => (
                              <Link
                                key={child.id}
                                href={`/collections/${child.slug}`}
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
              <Link
                href='/shop'
                onClick={onClose}
                className='mt-2 flex items-center justify-center rounded-2xl border-2 border-border py-4 text-lg font-bold text-ink transition-colors hover:bg-surface-variant active:scale-95'
              >
                Shop Shop All &rarr;
              </Link>
              <div className='mt-6 grid grid-cols-2 gap-4 pt-8 border-t border-border'>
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
            </nav>

            {/* Brands Carousel */}
            {brands.length > 0 && (
              <div className='mb-8'>
                <h3 className='mb-4 text-sm font-bold uppercase tracking-wider text-ink-muted'>
                  Top Brands
                </h3>
                <div className='flex gap-4 overflow-x-auto hide-scrollbar pb-2'>
                  {brands.map(brand => (
                    <Link
                      key={brand.slug}
                      href={`/collections/brands/${brand.slug}`}
                      onClick={onClose}
                      className='flex h-16 w-24 shrink-0 items-center justify-center rounded-2xl bg-surface-variant p-3'
                    >
                      {brand.logo_url ? (
                        <Image
                          src={brand.logo_url}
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
          </div>

          {/* Bottom Dock */}
          <div className='flex items-center justify-between border-t border-border bg-surface p-6 pb-8'>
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
                  user.user_metadata?.full_name ||
                  'Account'}
              </Link>
            ) : (
              <Link
                href='/auth/signin'
                onClick={onClose}
                className='flex items-center gap-3 text-lg font-bold text-ink'
              >
                <div className='flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant'>
                  <TbUser className='h-6 w-6' />
                </div>
                Sign In
              </Link>
            )}

            <div className='rounded-full bg-surface-variant p-1'>
              <ThemeToggle />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
