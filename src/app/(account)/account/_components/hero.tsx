import React from "react"
import type { Profile } from "@app-types/crm"
import { Identicon } from "@components/ui/identicon"
import { formatUserName, getUserSeed, formatMemberSince } from "@lib/utils/user"
import { RoleBadge } from "@/app/(account)/account/_components/role-badge"
import { HeroShell } from "@/app/(account)/account/_components/hero-shell"
import { HeroPattern } from "@/app/(account)/account/_components/hero-pattern"

type DashboardHeroProps = {
  profile: Profile | null
}

export function DashboardHero({ profile }: DashboardHeroProps) {
  const seed = getUserSeed(profile)
  const memberSince = formatMemberSince(profile?.created_at)

  return (
    <HeroShell background={<HeroPattern />} className='h-56 bg-dark-base'>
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
    </HeroShell>
  )
}
