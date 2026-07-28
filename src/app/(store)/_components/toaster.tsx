"use client"

import { AnimatePresence, motion } from "motion/react"
import { TbCheck, TbInfoCircle, TbAlertTriangle, TbX } from "react-icons/tb"
import { useToastStore } from "@/store/toastStore"
import type { ToastType } from "@app-types/ui/store"
import { springTransition, toastVariants } from "@lib/motion"
import { Button } from "@/components/ui/button"
import { useCallback } from "react"

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <TbCheck className='size-5 text-success' />,
  error: <TbX className='size-5 text-destructive' />,
  info: <TbInfoCircle className='size-5 text-info' />,
  warning: <TbAlertTriangle className='size-5 text-warning' />,
}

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
      variants={toastVariants}
      initial='hidden'
      animate='visible'
      exit='exit'
      transition={springTransition}
      className='bg-card/90 backdrop-blur-md border border-border pointer-events-auto relative flex w-full items-start gap-4 rounded-2xl p-4 shadow-xl'
    >
      <div className='flex shrink-0 items-center justify-center pt-0.5'>
        {iconMap[toast.type ?? "info"]}
      </div>

      <div className='flex flex-1 flex-col'>
        <span className='text-sm font-bold text-foreground'>{toast.title}</span>
        {toast.description && (
          <span className='mt-1 text-xs font-medium text-muted-foreground leading-relaxed'>
            {toast.description}
          </span>
        )}
      </div>

      <Button
        type='button'
        onClick={handleDismiss}
        variant='ghost'
        size='icon-sm'
        aria-label='Close toast'
        className='shrink-0 rounded-full size-8 p-0'
      >
        <TbX className='size-4' />
      </Button>
    </motion.div>
  )
}
