'use client'

import { AnimatePresence, motion } from 'motion/react'
import { TbCheck, TbInfoCircle, TbAlertTriangle, TbX } from 'react-icons/tb'
import { useToastStore } from '@/store/toastStore'
import type { ToastType } from '@app-types/ui/store'
import { springTransition } from '@lib/motion'

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <TbCheck className='h-5 w-5 text-success' />,
  error: <TbX className='h-5 w-5 text-error' />,
  info: <TbInfoCircle className='h-5 w-5 text-info' />,
  warning: <TbAlertTriangle className='h-5 w-5 text-warning' />,
}

export function Toaster() {
  const { toasts, dismissToast } = useToastStore()

  return (
    <div
      className='fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-3 px-4 md:px-0'
      role='status'
      aria-live='polite'
      aria-atomic='false'
    >
      <AnimatePresence>
        {toasts.map(toast => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
            transition={springTransition}
            className='glass pointer-events-auto relative flex w-full items-start gap-4 rounded-2xl p-4 shadow-xl'
          >
            <div className='flex shrink-0 items-center justify-center pt-0.5'>
              {iconMap[toast.type ?? 'info']}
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
              onClick={() => {
                dismissToast(toast.id)
              }}
              className='flex shrink-0 items-center justify-center rounded-full p-1 text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink'
              aria-label='Close toast'
            >
              <TbX className='h-4 w-4' />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
