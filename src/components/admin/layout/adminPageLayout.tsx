import Link from 'next/link'
import React from 'react'

interface BreadcrumbItem {
  label: string
  href?: string
}

interface AdminPageHeaderProps {
  title: string
  breadcrumbs: BreadcrumbItem[]
}

export function AdminPageHeader({ title, breadcrumbs }: AdminPageHeaderProps) {
  return (
    <div className='flex items-center justify-between mb-4 shrink-0'>
      <h1 className='text-xl font-semibold text-ink'>{title}</h1>
      <div className='flex items-center gap-2 text-sm text-ink-muted'>
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <span className='text-xs select-none'>/</span>}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className='hover:text-ink transition-colors'
              >
                {crumb.label}
              </Link>
            ) : (
              <span className='font-medium text-ink capitalize'>
                {crumb.label}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

interface AdminTableCardProps {
  children: React.ReactNode
  className?: string
}

export function AdminTableCard({
  children,
  className = '',
}: AdminTableCardProps) {
  return (
    <div
      className={`rounded-lg border border-border/40 bg-surface shadow-sm overflow-hidden flex flex-col ${className}`}
    >
      {children}
    </div>
  )
}

interface AdminTableToolbarProps {
  searchElement?: React.ReactNode
  filterElement?: React.ReactNode
  actionsElement?: React.ReactNode
}

export function AdminTableToolbar({
  searchElement,
  filterElement,
  actionsElement,
}: AdminTableToolbarProps) {
  return (
    <div className='p-5 flex items-center justify-between gap-4 border-b border-border/40'>
      <div className='flex items-center gap-4'>{searchElement}</div>
      <div className='flex-1'>{filterElement}</div>
      {actionsElement && (
        <div className='flex items-center gap-2'>{actionsElement}</div>
      )}
    </div>
  )
}
