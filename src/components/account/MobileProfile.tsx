import React from 'react'
import type { Profile } from '@app-types/user'
import { Identicon } from '@components/ui/identicon'
import { ProfileStatCard } from '@components/ui/profileStatCard'
import { formatUserName, getUserSeed, formatMemberSince } from '@lib/utils/user'
import { RoleBadge } from '@/components/account/RoleBadge'

type DashboardMobileProfileProps = {
  profile: Profile | null
  impactData:
    | {
        devices_refurbished: number
        total_saved_kes: number
      }[]
    | null
}

export function DashboardMobileProfile({
  profile,
  impactData,
}: DashboardMobileProfileProps) {
  const seed = getUserSeed(profile)
  const memberSince = formatMemberSince(profile?.created_at)

  const firstImpactRow =
    impactData && Array.isArray(impactData) ? impactData[0] : null
  const devicesRefurbished = firstImpactRow?.devices_refurbished ?? 0
  const totalSavedKes = Number(firstImpactRow?.total_saved_kes ?? 0)

  return (
    <div className='flex flex-col md:hidden w-full mb-4'>
      <ProfileStatCard
        anchor={
          <div className='rounded-full border-4 border-surface bg-surface overflow-hidden flex items-center justify-center shadow-md'>
            <Identicon seed={seed} size={64} />
          </div>
        }
        title={formatUserName(profile?.first_name, profile?.last_name)}
        subtitle={`Member since ${memberSince}`}
        badge={
          profile?.role ? (
            <RoleBadge role={profile.role} theme='light' />
          ) : undefined
        }
        leftStat={{ label: 'REFURBISHED', value: devicesRefurbished }}
        rightStat={{
          label: 'SAVED',
          value: `KES ${totalSavedKes.toLocaleString()}`,
          valueClass: 'text-primary',
        }}
      />
    </div>
  )
}
