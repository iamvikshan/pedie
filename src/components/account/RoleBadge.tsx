import React from 'react'
import { Badge } from '@components/ui/badge'
import { TbCrown, TbEdit, TbHeadset } from 'react-icons/tb'

type RoleBadgeProps = {
  role?: string | null | undefined
  theme?: 'dark' | 'light' | undefined
}

export function RoleBadge({ role, theme = 'dark' }: RoleBadgeProps) {
  if (!role) return null

  const Icon =
    role === 'admin'
      ? TbCrown
      : role === 'editor'
        ? TbEdit
        : role === 'support'
          ? TbHeadset
          : null

  const content = (
    <span className='flex items-center gap-1.5'>
      {Icon && <Icon className='h-3.5 w-3.5' />}
      {role}
    </span>
  )

  if (theme === 'dark') {
    return (
      <Badge
        variant={role === 'admin' ? 'premium' : 'default'}
        className='bg-white/20 text-white border border-white/10 font-bold capitalize'
      >
        {content}
      </Badge>
    )
  }

  return (
    <Badge
      variant={role === 'admin' ? 'premium' : 'default'}
      className='font-bold capitalize'
    >
      {content}
    </Badge>
  )
}
