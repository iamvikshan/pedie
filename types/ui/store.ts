// Active Order Overlay Store
export type ActiveOrderOverlayStore = {
  isOpen: boolean
  openActiveOrderDrawer: () => void
  closeActiveOrderDrawer: () => void
}

// Toast Zustand Store
export type ToastType = "success" | "error" | "info" | "warning"

export type Toast = {
  id: string
  title: string
  description?: string
  type?: ToastType
  duration?: number
}

export type ToastState = {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, "id">) => void
  dismissToast: (id: string) => void
}
