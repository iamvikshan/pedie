import { KpiCards } from "@/app/_admin/admin/_components/kpi-cards"
import { RecentOrders } from "@/app/_admin/admin/_components/recent-orders"
import { RevenueChart } from "@/app/_admin/admin/_components/revenue-chart"
import type { AdminOrderRow } from "@app-types/banned/crm"
import {
  getAdminDashboardStats,
  getAdminOrders,
  getRevenueData,
} from "@data/admin"

export default async function AdminDashboardPage() {
  const [statsResult, revenueResult, ordersResult] = await Promise.allSettled([
    getAdminDashboardStats(),
    getRevenueData(30),
    getAdminOrders({ limit: 10 }),
  ])

  const stats =
    statsResult.status === "fulfilled"
      ? statsResult.value
      : {
          totalRevenue: 0,
          ordersToday: 0,
          pendingOrders: 0,
          activeListings: 0,
          totalCustomers: 0,
          preOrderVolume: 0,
          averageMargin: 0,
          deliveryFees: 0,
        }
  const revenueData =
    revenueResult.status === "fulfilled" ? revenueResult.value : []
  const recentOrders =
    ordersResult.status === "fulfilled"
      ? ordersResult.value
      : { data: [] as AdminOrderRow[], total: 0, page: 1, totalPages: 0 }

  const ordersList = recentOrders.data

  return (
    <div className='space-y-6'>
      <KpiCards stats={stats} />
      <RevenueChart data={revenueData} />
      <RecentOrders orders={ordersList} />
    </div>
  )
}
