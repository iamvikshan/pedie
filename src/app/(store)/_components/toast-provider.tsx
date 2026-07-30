"use client"

import { ToastProvider } from "@components/ui/toast"

/**
 * Client boundary for the toast system. The (store) layout is a server
 * component and cannot mount the client ToastProvider (which carries the
 * function-bearing toastManager) directly.
 */
export function StoreToastProvider({
  children,
}: {
  children: React.ReactNode
}) {
  return <ToastProvider position='bottom-right'>{children}</ToastProvider>
}
