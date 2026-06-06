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
} from 'react-icons/tb'

import type { UserRole } from '@lib/auth/roles'

const navItems: { href: string; label: string; icon: IconType }[] = [
  { href: '/admin', label: 'Dashboard', icon: TbLayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: TbPackage },
  { href: '/admin/listings', label: 'Listings', icon: TbTags },
  { href: '/admin/orders', label: 'Orders', icon: TbShoppingBag },
  { href: '/admin/customers', label: 'Customers', icon: TbUsers },
  { href: '/admin/categories', label: 'Categories', icon: TbCategory },
  { href: '/admin/reviews', label: 'Reviews', icon: TbStar },
  { href: '/admin/newsletter', label: 'Newsletter', icon: TbMail },
  { href: '/admin/sync', label: 'Sync', icon: TbRefresh },
  { href: '/admin/media', label: 'Media', icon: TbCloudUpload },
]

interface AdminSidebarProps {
  role: UserRole
}

export function AdminSidebar({ role }: AdminSidebarProps) {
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
      ].includes(item.href)
    }
    if (role === 'editor') {
      return [
        '/admin',
        '/admin/products',
        '/admin/listings',
        '/admin/categories',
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
        className='mb-4 md:hidden'
        onClick={() => setMobileOpen(!mobileOpen)}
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
          className='mb-4 rounded-lg border border-border bg-surface-variant p-2 md:hidden'
        >
          {allowedItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive(item.href)
                  ? 'bg-primary text-on-primary'
                  : 'text-ink hover:bg-surface-variant/80'
              }`}
            >
              <item.icon className='size-5 shrink-0' aria-hidden='true' />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      )}

      {/* Desktop sidebar */}
      <aside className='hidden md:block md:w-56 md:shrink-0'>
        <nav className='space-y-1'>
          {allowedItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm transition-colors ${
                isActive(item.href)
                  ? 'bg-primary text-on-primary'
                  : 'text-ink hover:bg-surface-variant/80'
              }`}
            >
              <item.icon className='size-5 shrink-0' aria-hidden='true' />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>
    </>
  )
}
