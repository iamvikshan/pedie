import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { AdminShell } from "@components/admin/admin-shell"
import { AdminProviders } from "@components/admin/providers"
import { getActiveStaffRole } from "@lib/auth/staff"

/**
 * Route-group layout for the /elpida back office.
 *
 * Authoritative access gate: a roster-backed check (`current_staff_role()`), so
 * revoking a staff member takes effect immediately — not when their JWT expires.
 * proxy.ts is only the coarse edge pre-filter. Non-staff never see the shell.
 */
export default async function ElpidaLayout({
  children,
}: {
  children: ReactNode
}) {
  const role = await getActiveStaffRole()
  if (!role) notFound()

  return (
    <AdminProviders>
      <AdminShell>{children}</AdminShell>
    </AdminProviders>
  )
}
