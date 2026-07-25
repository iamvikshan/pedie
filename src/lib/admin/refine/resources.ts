import type { ResourceProps } from "@refinedev/core"

/**
 * Refine resource map for the /elpida admin. Grows one entry per CRUD module as
 * they land; custom RPC-first modules (units, payments) stay outside Refine.
 */
export const RESOURCES: ResourceProps[] = [
  {
    name: "orders",
    list: "/elpida/orders",
    show: "/elpida/orders/:id",
    meta: { label: "Orders", canDelete: false },
  },
]
