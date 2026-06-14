import { formatKes } from '@/lib/pricing'
import type { AdminDashboardStats } from '@data/admin'
import type { IconType } from 'react-icons'
import {
  TbClockHour4,
  TbCoins,
  TbHourglass,
  TbPackage,
  TbPercentage,
  TbTags,
  TbTruckDelivery,
  TbUsers,
} from 'react-icons/tb'

interface KpiCardsProps {
  stats: AdminDashboardStats
}

const kpiConfig: {
  key: keyof AdminDashboardStats
  label: string
  icon: IconType
  format: (v: number) => string
}[] = [
  {
    key: 'totalRevenue',
    label: 'Total Revenue',
    icon: TbCoins,
    format: (v: number) => formatKes(v),
  },
  {
    key: 'ordersToday',
    label: 'Orders Today',
    icon: TbPackage,
    format: (v: number) => v.toString(),
  },
  {
    key: 'pendingOrders',
    label: 'Pending Orders',
    icon: TbClockHour4,
    format: (v: number) => v.toString(),
  },
  {
    key: 'activeListings',
    label: 'Active Listings',
    icon: TbTags,
    format: (v: number) => v.toString(),
  },
  {
    key: 'totalCustomers',
    label: 'Total Customers',
    icon: TbUsers,
    format: (v: number) => v.toString(),
  },
  {
    key: 'preOrderVolume',
    label: 'Pre-orders Count',
    icon: TbHourglass,
    format: (v: number) => v.toString(),
  },
  {
    key: 'averageMargin',
    label: 'Average Margin',
    icon: TbPercentage,
    format: (v: number) => `${v.toFixed(1)}%`,
  },
  {
    key: 'deliveryFees',
    label: 'Delivery Fees',
    icon: TbTruckDelivery,
    format: (v: number) => formatKes(v),
  },
]

export function KpiCards({ stats }: KpiCardsProps) {
  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-8'>
      {kpiConfig.map(kpi => (
        <div
          key={kpi.key}
          className='rounded-lg border border-border bg-surface-variant p-4'
        >
          <div className='flex items-center gap-2'>
            <kpi.icon className='size-6 text-ink-muted' aria-hidden='true' />
            <span className='text-sm text-ink-muted'>{kpi.label}</span>
          </div>
          <p className='mt-2 text-2xl font-bold text-ink'>
            {kpi.format(stats[kpi.key] ?? 0)}
          </p>
        </div>
      ))}
    </div>
  )
}
