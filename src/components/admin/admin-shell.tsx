import type { ReactNode } from "react"
import { AdminSidebar } from "./admin-sidebar"
import { AdminTopbar } from "./admin-topbar"

/**
 * The /elpida back-office shell: a fixed navigation rail, a sticky top bar, and
 * a scrollable content column. The root carries the `elpida` class, which scopes
 * the unified design tokens (DESIGN.md) so the storefront stays on its legacy
 * palette. Persistent chrome is opaque — glass is reserved for transient
 * overlays only.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className='elpida flex min-h-dvh w-full bg-background text-foreground'>
      <AdminSidebar />
      <div className='flex min-w-0 flex-1 flex-col'>
        <AdminTopbar />
        <main className='flex-1 px-4 py-6 md:px-8 md:py-8'>{children}</main>
      </div>
    </div>
  )
}
