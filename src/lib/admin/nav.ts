import type { Icon } from "@tabler/icons-react"
import {
  IconChartBar,
  IconCreditCard,
  IconDeviceMobile,
  IconDiscount,
  IconFileText,
  IconLayoutDashboard,
  IconSettings,
  IconShieldLock,
  IconShoppingCart,
  IconStack2,
  IconTruckDelivery,
  IconUsers,
} from "@tabler/icons-react"

/**
 * A staff permission key — mirrors public.role_permissions. Forward hook: once
 * the auth wiring lands, the sidebar filters items by the caller's JWT
 * staff_role via public.authorize(). Not enforced client-side yet.
 */
export type NavPermission = string

export type NavItem = {
  label: string
  href: string
  icon: Icon
  permission?: NavPermission
  /** Module not yet built — rendered disabled with a "soon" tag. */
  soon?: boolean
}

export type NavSection = {
  heading: string
  items: NavItem[]
}

/** The /elpida module map. Reflects the tiers in openwiki/architecture/admin.md. */
export const ADMIN_NAV: NavSection[] = [
  {
    heading: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/elpida",
        icon: IconLayoutDashboard,
        permission: "analytics.read",
      },
    ],
  },
  {
    heading: "Commerce",
    items: [
      {
        label: "Orders",
        href: "/elpida/orders",
        icon: IconShoppingCart,
        permission: "orders.read",
      },
      {
        label: "Units",
        href: "/elpida/units",
        icon: IconDeviceMobile,
        permission: "units.read",
        soon: true,
      },
      {
        label: "Payments",
        href: "/elpida/payments",
        icon: IconCreditCard,
        permission: "payments.read",
        soon: true,
      },
      {
        label: "Deliveries",
        href: "/elpida/deliveries",
        icon: IconTruckDelivery,
        permission: "deliveries.read",
        soon: true,
      },
    ],
  },
  {
    heading: "Catalog",
    items: [
      {
        label: "Catalog",
        href: "/elpida/catalog",
        icon: IconStack2,
        permission: "catalog.read",
        soon: true,
      },
      {
        label: "Discounts",
        href: "/elpida/discounts",
        icon: IconDiscount,
        permission: "discounts.read",
        soon: true,
      },
      {
        label: "Content",
        href: "/elpida/content",
        icon: IconFileText,
        permission: "content.read",
        soon: true,
      },
    ],
  },
  {
    heading: "People & insight",
    items: [
      {
        label: "Customers",
        href: "/elpida/customers",
        icon: IconUsers,
        permission: "customers.read",
        soon: true,
      },
      {
        label: "Analytics",
        href: "/elpida/analytics",
        icon: IconChartBar,
        permission: "analytics.read",
        soon: true,
      },
    ],
  },
  {
    heading: "Admin",
    items: [
      {
        label: "Staff",
        href: "/elpida/staff",
        icon: IconShieldLock,
        permission: "staff.read",
        soon: true,
      },
      {
        label: "Settings",
        href: "/elpida/settings",
        icon: IconSettings,
        soon: true,
      },
    ],
  },
]
