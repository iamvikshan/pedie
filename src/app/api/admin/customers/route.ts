import { getAdminCustomers } from "@data/admin"
import { requireAdmin } from "@lib/auth/adminGuard"
import { NextResponse } from "next/server"

import type { UserRole } from "@app-types/banned/crm"
import type { AdminCustomerFilters } from "@app-types/ui/admin"

export async function GET(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const url = new URL(request.url)
    const search = url.searchParams.get("search") ?? undefined
    const role = url.searchParams.get("role") ?? undefined
    const page = Math.max(
      1,
      Math.floor(Number(url.searchParams.get("page")) || 1),
    )
    const rawLimit = Number(url.searchParams.get("limit")) || 10
    const limit = Math.min(Math.max(rawLimit, 1), 100)

    const filters: AdminCustomerFilters = {
      page,
      limit,
      search,
      role: role as UserRole | undefined,
    }

    const result = await getAdminCustomers(filters)
    return NextResponse.json(result)
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}
