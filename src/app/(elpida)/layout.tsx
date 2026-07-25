import type { ReactNode } from "react"
import { AdminShell } from "@components/admin/admin-shell"

/**
 * Route-group layout for the /elpida back office. Access is gated by proxy.ts
 * off the JWT `app_metadata.staff_role` (added in the auth-wiring step), so this
 * layout assumes an authorized staff caller and only supplies the shell. The
 * `.elpida` token scope is applied on the shell root.
 */
export default function ElpidaLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
