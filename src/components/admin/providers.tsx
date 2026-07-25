"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"

/**
 * Admin-scoped React Query provider, wrapped at the (elpida) layout so only the
 * back office pays for it — the storefront is untouched. This is the query
 * foundation; Refine mounts on top of it per-module (orders, catalog, …) as
 * those land, rather than app-wide up front.
 */
export function AdminProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
