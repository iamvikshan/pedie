import { createAdminClient } from '@lib/supabase/admin'

export interface AdminDashboardStats {
  totalRevenue: number
  ordersToday: number
  pendingOrders: number
  activeListings: number
  totalCustomers: number
}

export interface RevenueDataPoint {
  date: string
  revenue: number
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = createAdminClient()

  const { data: revenueData } = await supabase
    .from('orders')
    .select('total_kes')
    .in('status', ['confirmed', 'processing', 'shipped', 'delivered'])

  const totalRevenue =
    revenueData?.reduce((sum, o) => sum + (o.total_kes || 0), 0) ?? 0

  const now = new Date()
  const eatOffset = 3 * 60 * 60 * 1000 // UTC+3
  const eatNow = new Date(now.getTime() + eatOffset)
  const todayStart = new Date(
    Date.UTC(
      eatNow.getUTCFullYear(),
      eatNow.getUTCMonth(),
      eatNow.getUTCDate()
    ) - eatOffset
  )

  const { count: ordersToday } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', todayStart.toISOString())

  const { count: pendingOrders } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')

  const { count: activeListings } = await supabase
    .from('listings')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active')

  const { count: totalCustomers } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'customer')

  return {
    totalRevenue,
    ordersToday: ordersToday ?? 0,
    pendingOrders: pendingOrders ?? 0,
    activeListings: activeListings ?? 0,
    totalCustomers: totalCustomers ?? 0,
  }
}

export async function getRevenueData(
  days: number = 30
): Promise<RevenueDataPoint[]> {
  const supabase = createAdminClient()

  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  const { data: orders } = await supabase
    .from('orders')
    .select('total_kes, created_at')
    .in('status', ['confirmed', 'processing', 'shipped', 'delivered'])
    .gte('created_at', startDate.toISOString())
    .order('created_at', { ascending: true })

  const revenueMap = new Map<string, number>()

  for (let i = 0; i < days; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    const dateStr = d.toISOString().split('T')[0]
    revenueMap.set(dateStr, 0)
  }

  for (const order of orders ?? []) {
    if (order.created_at) {
      const dateStr = order.created_at.split('T')[0]
      revenueMap.set(dateStr, (revenueMap.get(dateStr) ?? 0) + order.total_kes)
    }
  }

  return Array.from(revenueMap.entries()).map(([date, revenue]) => ({
    date,
    revenue,
  }))
}
