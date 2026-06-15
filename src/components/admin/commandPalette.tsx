'use client'

import { Command } from 'cmdk'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { useDismiss } from '@/hooks/useDismiss'
import { AnimatePresence, motion } from 'motion/react'
import { springTransition } from '@/lib/motion'
import {
  TbCategory,
  TbLayoutDashboard,
  TbMail,
  TbPackage,
  TbRefresh,
  TbShoppingBag,
  TbStar,
  TbTags,
  TbUsers,
  TbCloudUpload,
  TbAward,
  TbDiscount,
  TbTruckDelivery,
  TbPalette,
  TbReceipt,
  TbFileImport,
} from 'react-icons/tb'

export function AdminCommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  useDismiss({
    isOpen: open,
    onClose: () => {
      setOpen(false)
    },
    lockScroll: true,
  })

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen(o => !o)
      }
    }
    window.addEventListener('keydown', down)
    return () => {
      window.removeEventListener('keydown', down)
    }
  }, [])

  const navigate = (href: string) => {
    router.push(href)
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/80'
          onClick={() => {
            setOpen(false)
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={springTransition}
            className='w-full max-w-xl rounded-3xl border border-border bg-surface shadow-lg overflow-hidden'
            onClick={e => {
              e.stopPropagation()
            }}
          >
            <Command
              label='Admin Navigation Command Palette'
              className='flex flex-col h-full'
            >
              <div className='flex items-center gap-2 border-b border-border px-3 py-2.5'>
                <span className='text-ink-muted text-sm font-semibold select-none'>
                  /
                </span>
                <Command.Input
                  autoFocus
                  placeholder='Search administration commands...'
                  className='w-full bg-transparent text-sm text-ink outline-none border-none placeholder:text-ink-muted placeholder:text-sm'
                />
              </div>
              <Command.List className='max-h-[300px] overflow-y-auto p-2 space-y-1'>
                <Command.Empty className='text-sm text-ink-muted px-4 py-3 text-center'>
                  No commands found.
                </Command.Empty>

                <Command.Group
                  heading='Navigation'
                  className='text-xs font-semibold text-ink-muted px-2 py-1.5 select-none'
                >
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbLayoutDashboard className='size-4 shrink-0 text-ink-muted' />
                    <span>Dashboard</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/products')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbPackage className='size-4 shrink-0 text-ink-muted' />
                    <span>Products Catalog</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/listings')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbTags className='size-4 shrink-0 text-ink-muted' />
                    <span>Listings Triage</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/orders')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbShoppingBag className='size-4 shrink-0 text-ink-muted' />
                    <span>Orders Dashboard</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/customers')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbUsers className='size-4 shrink-0 text-ink-muted' />
                    <span>Customers Ledger</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/categories')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbCategory className='size-4 shrink-0 text-ink-muted' />
                    <span>Categories</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/brands')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbAward className='size-4 shrink-0 text-ink-muted' />
                    <span>Brands Registry</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/promotions')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbDiscount className='size-4 shrink-0 text-ink-muted' />
                    <span>Promotions Campaign</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/delivery-zones')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbTruckDelivery className='size-4 shrink-0 text-ink-muted' />
                    <span>Delivery Zones</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/color-dictionary')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbPalette className='size-4 shrink-0 text-ink-muted' />
                    <span>Color Dictionary</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/transactions')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbReceipt className='size-4 shrink-0 text-ink-muted' />
                    <span>Transactions Ledger</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/import-metadata')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbFileImport className='size-4 shrink-0 text-ink-muted' />
                    <span>Import Metadata Logs</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/reviews')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbStar className='size-4 shrink-0 text-ink-muted' />
                    <span>Customer Reviews</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/newsletter')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbMail className='size-4 shrink-0 text-ink-muted' />
                    <span>Newsletter</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/sync')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbRefresh className='size-4 shrink-0 text-ink-muted' />
                    <span>Sheets Sync</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      navigate('/admin/media')
                    }}
                    className='flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink cursor-pointer select-none data-[selected=true]:bg-surface-variant data-[selected=true]:text-ink data-[selected=true]:outline-none'
                  >
                    <TbCloudUpload className='size-4 shrink-0 text-ink-muted' />
                    <span>Media Assets</span>
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
