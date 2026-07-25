import type { IconType } from "react-icons"
import {
  TbChartBar,
  TbCreditCard,
  TbDeviceMobile,
  TbDiscount,
  TbFileText,
  TbLayoutDashboard,
  TbSettings,
  TbShieldLock,
  TbShoppingCart,
  TbStack2,
  TbTruckDelivery,
  TbUsers,
} from "react-icons/tb"

/**
 * A staff permission key — mirrors public.role_permissions. Forward hook: once
 * the auth wiring lands, the sidebar filters items by the caller's JWT
 * staff_role via public.authorize(). Not enforced client-side yet.
 */
export type NavPermission = string

export type NavItem = {
  label: string
  href: string
  icon: IconType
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
        icon: TbLayoutDashboard,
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
        icon: TbShoppingCart,
        permission: "orders.read",
        soon: true,
      },
      {
        label: "Units",
        href: "/elpida/units",
        icon: TbDeviceMobile,
        permission: "units.read",
        soon: true,
      },
      {
        label: "Payments",
        href: "/elpida/payments",
        icon: TbCreditCard,
        permission: "payments.read",
        soon: true,
      },
      {
        label: "Deliveries",
        href: "/elpida/deliveries",
        icon: TbTruckDelivery,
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
        icon: TbStack2,
        permission: "catalog.read",
        soon: true,
      },
      {
        label: "Discounts",
        href: "/elpida/discounts",
        icon: TbDiscount,
        permission: "discounts.read",
        soon: true,
      },
      {
        label: "Content",
        href: "/elpida/content",
        icon: TbFileText,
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
        icon: TbUsers,
        permission: "customers.read",
        soon: true,
      },
      {
        label: "Analytics",
        href: "/elpida/analytics",
        icon: TbChartBar,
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
        icon: TbShieldLock,
        permission: "staff.read",
        soon: true,
      },
      {
        label: "Settings",
        href: "/elpida/settings",
        icon: TbSettings,
        soon: true,
      },
    ],
  },
]
