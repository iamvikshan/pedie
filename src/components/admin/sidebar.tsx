"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ADMIN_NAV } from "@lib/admin/nav"
import { Badge } from "@components/ui/badge"

function isActive(pathname: string, href: string): boolean {
  if (href === "/elpida") return pathname === "/elpida"
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The /elpida navigation rail. Opaque `sidebar` chrome (no glass) per DESIGN.md.
 * Items flagged `soon` render disabled until their module ships. Role-based
 * filtering hooks in once auth is wired (see nav.ts).
 */
export function AdminSidebar() {
  const pathname = usePathname()

  return (
    <aside className='hidden shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex md:w-64 md:flex-col'>
      <div className='flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5'>
        <span className='grid h-8 w-8 place-items-center rounded-lg bg-sidebar-primary font-heading text-sm font-extrabold text-sidebar-primary-foreground'>
          P
        </span>
        <div className='leading-tight'>
          <div className='font-heading text-sm font-extrabold'>Pedie</div>
          <div className='text-[11px] text-muted-foreground'>
            elpida · back office
          </div>
        </div>
      </div>

      <nav className='hide-scrollbar flex-1 overflow-y-auto px-3 py-4'>
        {ADMIN_NAV.map(section => (
          <div key={section.heading} className='mb-5'>
            <div className='px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase'>
              {section.heading}
            </div>
            <ul className='space-y-0.5'>
              {section.items.map(item => {
                const Icon = item.icon
                if (item.soon) {
                  return (
                    <li key={item.href}>
                      <span className='flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60 select-none'>
                        <Icon
                          className='h-[18px] w-[18px] shrink-0'
                          aria-hidden
                        />
                        <span className='flex-1'>{item.label}</span>
                        <Badge
                          variant='secondary'
                          size='sm'
                          className='rounded-full'
                        >
                          soon
                        </Badge>
                      </span>
                    </li>
                  )
                }
                const active = isActive(pathname, item.href)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60"}`}
                    >
                      <Icon
                        className='h-[18px] w-[18px] shrink-0'
                        aria-hidden
                      />
                      <span className='flex-1'>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
