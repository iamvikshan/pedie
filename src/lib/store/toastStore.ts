import { create } from 'zustand'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: string
  title: string
  description?: string
  type?: ToastType
  duration?: number
}

interface ToastState {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void
}

// Module-level map to track toast timeout handles to prevent memory leaks
// and ghost updates when toasts are manually dismissed.
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()

// Robust ID generator with fallback for older environments
const generateId = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // Fallback if crypto is unavailable
  return Math.random().toString(36).substring(2, 15)
}

export const useToastStore = create<ToastState>(set => ({
  toasts: [],

  addToast: toast => {
    const id = generateId()
    const duration = toast.duration ?? 5000 // 5 seconds default

    set(state => ({
      toasts: [...state.toasts, { ...toast, id }],
    }))

    // Auto-dismiss logic
    if (duration !== Infinity) {
      const timerId = setTimeout(() => {
        set(state => ({
          toasts: state.toasts.filter(t => t.id !== id),
        }))
        // Clean up the timer reference after auto-execution
        toastTimers.delete(id)
      }, duration)

      // Store the timer handle so it can be cleared manually
      toastTimers.set(id, timerId)
    }
  },

  dismissToast: id => {
    // If the toast is manually dismissed, cancel the pending auto-dismiss timer
    if (toastTimers.has(id)) {
      clearTimeout(toastTimers.get(id))
      toastTimers.delete(id)
    }

    set(state => ({
      toasts: state.toasts.filter(t => t.id !== id),
    }))
  },
}))
