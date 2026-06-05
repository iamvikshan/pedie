import React from 'react'
import { ProfileStatCard } from '@components/ui/profileStatCard'
import { TbLeaf } from 'react-icons/tb'

interface DashboardImpactCardProps {
  impactData: Array<{
    devices_refurbished: number
    total_saved_kes: number
  }> | null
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
            <TbLeaf size={32} />
          </div>
        }
        title='Sustainability Impact'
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
