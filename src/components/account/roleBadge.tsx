import React from 'react'
import { Badge } from '@components/ui/badge'

interface RoleBadgeProps {
  role?: string | null
  theme?: 'dark' | 'light'
}

export function RoleBadge({ role, theme = 'dark' }: RoleBadgeProps) {
  if (!role) return null

  if (theme === 'dark') {
    return (
      <Badge
        variant={role === 'admin' ? 'premium' : 'default'}
        className='bg-white/20 text-white border border-white/10 font-bold capitalize'
      >
        {role}
      </Badge>
    )
  }

  return (
    <Badge
      variant={role === 'admin' ? 'premium' : 'default'}
      className='font-bold capitalize'
    >
      {role}
    </Badge>
  )
}
