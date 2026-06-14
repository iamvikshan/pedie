import { createAdminClient } from '@lib/supabase/admin'

export interface AdminDashboardStats {
  totalRevenue: number
  ordersToday: number
  pendingOrders: number
  activeListings: number
  totalCustomers: number
  preOrderVolume: number
  averageMargin: number
  deliveryFees: number
}

export interface RevenueDataPoint {
  date: string
  revenue: number
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = createAdminClient()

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

  const [
    revenueRes,
    ordersTodayRes,
    pendingOrdersRes,
    activeListingsRes,
    totalCustomersRes,
    preOrderVolumeRes,
    listingsMarginRes,
  ] = await Promise.all([
    supabase
      .from('orders')
      .select('total_kes, shipping_fee_kes')
      .in('status', ['confirmed', 'processing', 'shipped', 'delivered']),
    supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', todayStart.toISOString()),
    supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active'),
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'customer'),
    supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .gt('deposit_amount_kes', 0),
    supabase
      .from('listings')
      .select('price_kes, cost_kes')
      .eq('status', 'active')
      .gt('price_kes', 0)
      .not('cost_kes', 'is', null),
  ])

  const totalRevenue =
    revenueRes.data?.reduce((sum, o) => sum + (o.total_kes || 0), 0) ?? 0

  const deliveryFees =
    revenueRes.data?.reduce((sum, o) => sum + (o.shipping_fee_kes || 0), 0) ?? 0

  const ordersToday = ordersTodayRes.count ?? 0
  const pendingOrders = pendingOrdersRes.count ?? 0
  const activeListings = activeListingsRes.count ?? 0
  const totalCustomers = totalCustomersRes.count ?? 0
  const preOrderVolume = preOrderVolumeRes.count ?? 0

  let averageMargin = 0
  const listingsData = listingsMarginRes.data ?? []
  if (listingsData.length > 0) {
    const totalMargin = listingsData.reduce((sum, item) => {
      const price = Number(item.price_kes)
      const cost = Number(item.cost_kes || 0)
      const margin = price > 0 ? ((price - cost) / price) * 100 : 0
      return sum + margin
    }, 0)
    averageMargin = totalMargin / listingsData.length
  }

  return {
    totalRevenue,
    ordersToday,
    pendingOrders,
    activeListings,
    totalCustomers,
    preOrderVolume,
    averageMargin,
    deliveryFees,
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
