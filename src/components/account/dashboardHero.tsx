import React from 'react'
import type { Profile } from '@app-types/user'
import { Identicon } from '@components/ui/identicon'
import { formatUserName, getUserSeed, formatMemberSince } from '@lib/utils/user'
import { RoleBadge } from '@components/account/roleBadge'

interface DashboardHeroProps {
  profile: Profile | null
}

export function DashboardHero({ profile }: DashboardHeroProps) {
  const seed = getUserSeed(profile)
  const memberSince = formatMemberSince(profile?.created_at)

  return (
    <div className='relative h-56 rounded-3xl overflow-hidden bg-surface-variant border border-border/50'>
      {/* Overlay bg-ink/30 backdrop-blur-sm */}
      <div className='absolute inset-0 bg-ink/30 backdrop-blur-sm z-0' />
      {/* Overlay bg-gradient-to-t from-ink/90 to-transparent */}
      <div className='absolute inset-0 bg-gradient-to-t from-ink/90 to-transparent z-10' />

      {/* Content absolute bottom-left */}
      <div className='absolute bottom-0 left-0 p-6 md:p-8 flex items-end gap-6 z-20 text-surface'>
        <div className='rounded-full border-4 border-surface bg-surface overflow-hidden flex items-center justify-center shadow-xl'>
          <Identicon seed={seed} size={80} />
        </div>
        <div className='flex flex-col gap-1.5 pb-1'>
          <h1 className='text-xl md:text-2xl font-bold text-white drop-shadow'>
            {formatUserName(profile?.first_name, profile?.last_name)}
          </h1>
          <div className='flex items-center gap-3 flex-wrap'>
            <span className='text-xs text-white/90 drop-shadow'>
              Member since {memberSince}
            </span>
            <RoleBadge role={profile?.role} theme='dark' />
          </div>
        </div>
      </div>
    </div>
  )
}
