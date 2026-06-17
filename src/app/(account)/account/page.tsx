import React from 'react'
import { getProfile, requireAuth } from '@lib/auth'
import { getOrdersByUser } from '@data/orders'
import { createClient } from '@lib/supabase/server'
import { DashboardBagCard } from '@/components/account/Client'
import { DashboardHero } from '@/components/account/Hero'
import { DashboardMobileProfile } from '@/components/account/MobileProfile'
import { DashboardRecentOrders } from '@/components/account/RecentOrders'
import { DashboardImpactCard } from '@/components/account/ImpactCard'
import { DashboardActionsGrid } from '@/components/account/ActionsGrid'
import { DashboardShippingAddress } from '@/components/account/ShippingAddress'

export default async function AccountDashboard() {
  const user = await requireAuth()
  const supabase = await createClient()

  const [profile, orders, { data: impactData, error: impactError }] =
    await Promise.all([
      getProfile(),
      getOrdersByUser(user.id),
      supabase.rpc('get_user_lifetime_impact', { user_uid: user.id }),
    ])

  if (impactError) {
    console.error('Failed to fetch user impact:', impactError.message)
  }

  return (
    <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
      <div className='hidden md:block md:col-span-3'>
        <DashboardHero profile={profile} />
      </div>

      <DashboardMobileProfile profile={profile} impactData={impactData} />

      <div className='md:col-span-2 flex flex-col gap-4'>
        <DashboardRecentOrders orders={orders} />
      </div>
      <div className='md:col-span-1 flex flex-col gap-4'>
        <DashboardBagCard />
      </div>
      <DashboardImpactCard impactData={impactData} />
      <div className='md:col-span-1 flex flex-col gap-4'>
        <DashboardActionsGrid role={profile?.role} />
      </div>
      <div className='md:col-span-1 flex flex-col gap-4'>
        <DashboardShippingAddress profile={profile} />
      </div>
    </div>
  )
}
