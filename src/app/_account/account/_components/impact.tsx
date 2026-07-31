import { ProfileStatCard } from "@/app/_account/account/_components/profile-stat-card"
import { IconLeaf } from "@tabler/icons-react"
import { formatPrice } from "@/lib/format"

type DashboardImpactCardProps = {
  impactData:
    | {
        devices_refurbished: number
        total_saved_kes: number
      }[]
    | null
}

export function DashboardImpactCard({ impactData }: DashboardImpactCardProps) {
  const firstImpactRow =
    impactData && Array.isArray(impactData) ? impactData[0] : null
  const devicesRefurbished = firstImpactRow?.devices_refurbished ?? 0
  const totalSavedKes = Number(firstImpactRow?.total_saved_kes ?? 0)

  return (
    <div className='hidden md:flex md:col-span-1 flex-col gap-4'>
      <ProfileStatCard
        anchor={
          <div className='h-16 w-16 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-inner'>
            <IconLeaf size={32} />
          </div>
        }
        title='Sustainability Impact'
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
