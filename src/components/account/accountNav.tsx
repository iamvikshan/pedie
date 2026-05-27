'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'

interface NavLink {
  href: string
  label: string
}

interface AccountNavProps {
  navLinks: NavLink[]
}

export function AccountNav({ navLinks }: AccountNavProps) {
  const pathname = usePathname()

  return (
    <>
      {/* Mobile horizontal nav */}
      <nav className='mb-6 flex gap-2 overflow-x-auto md:hidden'>
        {navLinks.map(link => {
          const isActive = pathname === link.href
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface-variant text-ink hover:bg-surface-variant/80'
              }`}
            >
              {link.label}
            </Link>
          )
        })}
      </nav>

      {/* Desktop sidebar */}
      <aside className='hidden md:block md:w-56 md:shrink-0'>
        <nav className='space-y-1'>
          {navLinks.map(link => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`block rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-ink hover:bg-surface-variant'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
      </aside>
    </>
  )
}
