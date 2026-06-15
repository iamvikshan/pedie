'use client'

import Link from 'next/link'
import { Button } from '@components/ui/button'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import type { IconType } from 'react-icons'
import {
  TbCategory,
  TbLayoutDashboard,
  TbMail,
  TbMenu2,
  TbPackage,
  TbRefresh,
  TbShoppingBag,
  TbStar,
  TbTags,
  TbUsers,
  TbX,
  TbCloudUpload,
  TbAward,
  TbDiscount,
  TbTruckDelivery,
  TbPalette,
  TbReceipt,
  TbFileImport,
} from 'react-icons/tb'

import type { UserRole } from '@lib/auth/roles'

const navItems: { href: string; label: string; icon: IconType }[] = [
  { href: '/admin', label: 'Dashboard', icon: TbLayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: TbPackage },
  { href: '/admin/listings', label: 'Listings', icon: TbTags },
  { href: '/admin/orders', label: 'Orders', icon: TbShoppingBag },
  { href: '/admin/customers', label: 'Customers', icon: TbUsers },
  { href: '/admin/categories', label: 'Categories', icon: TbCategory },
  { href: '/admin/brands', label: 'Brands', icon: TbAward },
  { href: '/admin/promotions', label: 'Promotions', icon: TbDiscount },
  {
    href: '/admin/delivery-zones',
    label: 'Delivery Zones',
    icon: TbTruckDelivery,
  },
  {
    href: '/admin/color-dictionary',
    label: 'Color Dictionary',
    icon: TbPalette,
  },
  { href: '/admin/transactions', label: 'Transactions', icon: TbReceipt },
  {
    href: '/admin/import-metadata',
    label: 'Import Metadata',
    icon: TbFileImport,
  },
  { href: '/admin/reviews', label: 'Reviews', icon: TbStar },
  { href: '/admin/newsletter', label: 'Newsletter', icon: TbMail },
  { href: '/admin/sync', label: 'Sync', icon: TbRefresh },
  { href: '/admin/media', label: 'Media', icon: TbCloudUpload },
]

type AdminSidebarProps = {
  role: UserRole
  collapsed?: boolean
}

export function AdminSidebar({ role, collapsed = false }: AdminSidebarProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  const allowedItems = navItems.filter(item => {
    if (role === 'admin') return true
    if (role === 'support') {
      return [
        '/admin',
        '/admin/orders',
        '/admin/customers',
        '/admin/reviews',
        '/admin/delivery-zones',
        '/admin/transactions',
      ].includes(item.href)
    }
    if (role === 'editor') {
      return [
        '/admin',
        '/admin/products',
        '/admin/listings',
        '/admin/categories',
        '/admin/brands',
        '/admin/promotions',
        '/admin/color-dictionary',
        '/admin/import-metadata',
        '/admin/media',
      ].includes(item.href)
    }
    return false
  })

  return (
    <>
      {/* Mobile hamburger button */}
      <Button
        type='button'
        variant='secondary'
        size='icon'
        className='md:hidden'
        onClick={() => {
          setMobileOpen(!mobileOpen)
        }}
        aria-label='Toggle admin menu'
        aria-expanded={mobileOpen}
        aria-controls='admin-sidebar'
      >
        {mobileOpen ? (
          <TbX className='size-5' />
        ) : (
          <TbMenu2 className='size-5' />
        )}
      </Button>

      {/* Mobile overlay nav */}
      {mobileOpen && (
        <nav
          id='admin-sidebar'
          className='mt-2 mb-4 rounded-lg border border-border bg-surface p-2 md:hidden flex flex-col gap-1'
        >
          {allowedItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                setMobileOpen(false)
              }}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                isActive(item.href)
                  ? 'bg-surface-variant text-ink font-medium border-l-2 border-ink'
                  : 'text-ink-muted hover:bg-surface-variant/50 hover:text-ink border-l-2 border-transparent'
              }`}
            >
              <item.icon className='size-5 shrink-0' aria-hidden='true' />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      )}

      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col h-full w-full`}>
        <nav className='space-y-1'>
          {allowedItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`flex items-center h-10 rounded-xl text-sm transition-colors overflow-hidden ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } ${
                isActive(item.href)
                  ? 'bg-surface-variant text-ink font-medium border-l-2 border-ink'
                  : 'text-ink-muted hover:bg-surface-variant/50 hover:text-ink border-l-2 border-transparent'
              }`}
            >
              <item.icon className='size-5 shrink-0' aria-hidden='true' />
              <span
                className={`truncate transition-all duration-200 ${collapsed ? 'hidden w-0 opacity-0' : 'block w-auto opacity-100'}`}
              >
                {item.label}
              </span>
            </Link>
          ))}
        </nav>
      </aside>
    </>
  )
}
