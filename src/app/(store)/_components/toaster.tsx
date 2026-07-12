"use client"

import { AnimatePresence, motion } from "motion/react"
import { TbCheck, TbInfoCircle, TbAlertTriangle, TbX } from "react-icons/tb"
import { useToastStore } from "@/store/toastStore"
import type { ToastType } from "@app-types/ui/store"
import { springTransition } from "@lib/motion"
import { useCallback } from "react"

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <TbCheck className='h-5 w-5 text-success' />,
  error: <TbX className='h-5 w-5 text-error' />,
  info: <TbInfoCircle className='h-5 w-5 text-info' />,
  warning: <TbAlertTriangle className='h-5 w-5 text-warning' />,
}

const TOAST_INITIAL = { opacity: 0, y: 20, scale: 0.95 }
const TOAST_ANIMATE = { opacity: 1, y: 0, scale: 1 }
const TOAST_EXIT = { opacity: 0, scale: 0.95, transition: { duration: 0.2 } }

export function Toaster() {
  const { toasts, dismissToast } = useToastStore()

  return (
    <output
      className='fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-3 px-4 md:px-0'
      aria-live='polite'
      aria-atomic='false'
    >
      <AnimatePresence>
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </AnimatePresence>
    </output>
  )
}

type ToastItemProps = {
  toast: {
    id: string
    title: string
    description?: string
    type?: ToastType
  }
  onDismiss: (id: string) => void
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const handleDismiss = useCallback(() => {
    onDismiss(toast.id)
  }, [toast.id, onDismiss])

  return (
    <motion.div
      layout
      initial={TOAST_INITIAL}
      animate={TOAST_ANIMATE}
      exit={TOAST_EXIT}
      transition={springTransition}
      className='glass pointer-events-auto relative flex w-full items-start gap-4 rounded-2xl p-4 shadow-xl'
    >
      <div className='flex shrink-0 items-center justify-center pt-0.5'>
        {iconMap[toast.type ?? "info"]}
      </div>

      <div className='flex flex-1 flex-col'>
        <span className='text-sm font-bold text-ink'>{toast.title}</span>
        {toast.description && (
          <span className='mt-1 text-xs font-medium text-ink-muted leading-relaxed'>
            {toast.description}
          </span>
        )}
      </div>

      <button
        type='button'
        onClick={handleDismiss}
        className='flex shrink-0 items-center justify-center rounded-full p-1 text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink'
        aria-label='Close toast'
      >
        <TbX className='h-4 w-4' />
      </button>
    </motion.div>
  )
}
