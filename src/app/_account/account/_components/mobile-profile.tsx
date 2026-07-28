import { ProfileStatCard } from "@/app/_account/account/_components/profile-stat-card"
import { RoleBadge } from "@/app/_account/account/_components/role-badge"
import { formatPrice } from "@/lib/format"
import type { Profile } from "@app-types/banned/crm"
import { Identicon } from "@components/ui/identicon"
import { formatMemberSince, formatUserName, getUserSeed } from "@utils/user"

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
  const totalSavedKes = firstImpactRow?.total_saved_kes ?? 0

  return (
    <div className='flex flex-col md:hidden w-full mb-4'>
      <ProfileStatCard
        anchor={
          <div className='rounded-full border-4 border-background bg-background overflow-hidden flex items-center justify-center shadow-md'>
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
        leftStat={{ label: "REFURBISHED", value: devicesRefurbished }}
        rightStat={{
          label: "SAVED",
          value: formatPrice(totalSavedKes),
          valueClass: "text-primary",
        }}
      />
    </div>
  )
}
