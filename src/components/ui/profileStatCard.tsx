import React from 'react'
import type { ReactNode } from 'react'
import { CardShell } from '@/components/ui/cardShell'

export interface StatItem {
  label: string
  value: string | number
  valueClass?: string
}

export interface ProfileStatCardProps {
  anchor: ReactNode
  title: string
  subtitle?: string
  badge?: ReactNode
  leftStat: StatItem
  rightStat: StatItem
  className?: string
}

export function ProfileStatCard({
  anchor,
  title,
  subtitle,
  badge,
  leftStat,
  rightStat,
  className = '',
}: ProfileStatCardProps) {
  return (
    <CardShell
      className={`flex flex-col p-6 gap-6 items-center justify-center h-full ${className}`}
    >
      {/* Header section */}
      <div className='flex flex-col items-center text-center gap-3'>
        {anchor}
        <div className='flex items-center justify-center gap-2 flex-wrap'>
          <span className='text-base font-bold text-ink'>{title}</span>
          {badge}
        </div>
        {subtitle && <span className='text-sm text-ink-muted'>{subtitle}</span>}
      </div>

      {/* Stats section */}
      <div className='grid grid-cols-2 gap-3 w-full'>
        {/* Left Stat Pill */}
        <div className='bg-surface-variant/50 rounded-2xl p-4 flex flex-col items-center'>
          <span className='text-[10px] text-ink-muted uppercase font-bold tracking-wider mb-1'>
            {leftStat.label}
          </span>
          <span
            className={`text-3xl font-black font-mono ${leftStat.valueClass || 'text-ink'}`}
          >
            {leftStat.value}
          </span>
        </div>

        {/* Right Stat Pill */}
        <div className='bg-surface-variant/50 rounded-2xl p-4 flex flex-col items-center'>
          <span className='text-[10px] text-ink-muted uppercase font-bold tracking-wider mb-1'>
            {rightStat.label}
          </span>
          <span
            className={`text-3xl font-black font-mono ${rightStat.valueClass || 'text-ink'}`}
          >
            {rightStat.value}
          </span>
        </div>
      </div>
    </CardShell>
  )
}
