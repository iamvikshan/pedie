"use client"

import { Refine } from "@refinedev/core"
import routerProvider from "@refinedev/nextjs-router/app"
import type { ReactNode } from "react"
import { accessControlProvider } from "@lib/admin/refine/access-control"
import { dataProvider } from "@lib/admin/refine/data-provider"
import { RESOURCES } from "@lib/admin/refine/resources"

/** Hoisted so the object identity is stable across renders. */
const REFINE_OPTIONS = { syncWithLocation: true, disableTelemetry: true }

/**
 * Admin-scoped Refine provider for the /elpida back office: Supabase data
 * provider (RLS-gated), Next App Router bindings, roster-backed access control,
 * and the resource map. Refine supplies the react-query context the whole
 * subtree uses. Mounted inside the (elpida) layout, which already gates access to
 * active staff.
 */
export function AdminProviders({ children }: { children: ReactNode }) {
  return (
    <Refine
      dataProvider={dataProvider}
      routerProvider={routerProvider}
      accessControlProvider={accessControlProvider}
      resources={RESOURCES}
      options={REFINE_OPTIONS}
    >
      {children}
    </Refine>
  )
}
