import type { ReactNode } from 'react'
import { CardShell } from '@components/ui/cardShell'

export interface DashboardActionCardProps {
  icon: ReactNode
  iconContainerClass?: string
  title: ReactNode
  children: ReactNode
  action: ReactNode
  className?: string
}

export function DashboardActionCard({
  icon,
  iconContainerClass = '',
  title,
  children,
  action,
  className = '',
}: DashboardActionCardProps) {
  return (
    <CardShell
      className={`flex flex-col p-6 justify-between h-full min-h-[160px] ${className}`.trim()}
    >
      <div>
        <div className='flex items-center gap-3 mb-4'>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-2xl shrink-0 ${iconContainerClass}`.trim()}
          >
            {icon}
          </div>
          <h3 className='text-sm font-bold text-ink'>{title}</h3>
        </div>
        <div>{children}</div>
      </div>
      <div className='mt-4'>{action}</div>
    </CardShell>
  )
}
