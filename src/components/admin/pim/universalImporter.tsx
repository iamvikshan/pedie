'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  TbBraces,
  TbChevronDown,
  TbChevronUp,
  TbCloudUpload,
  TbAlertTriangle,
  TbCheck,
} from 'react-icons/tb'
import { GlassModal } from '@/components/ui/glassModal'
import { Textarea } from '@/components/ui/inputs/textarea'
import { Button } from '@/components/ui/button'
import { executePimAction } from '@/lib/actions/pim'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'

type ImportLog = {
  index: number
  action: string
  identifier: string
  success: boolean
  error?: string
}

type ImportItem = {
  action?: unknown
  slug?: unknown
  sku?: unknown
  product_slug?: unknown
  identifier?: unknown
  [key: string]: unknown
}

const SAMPLE_TEMPLATE = [
  {
    action: 'upsert_brand',
    name: 'Apple',
    slug: 'apple',
    logo: 'brands/apple.webp',
    website: 'https://www.apple.com',
    sort_order: 0,
  },
  {
    action: 'upsert_category',
    name: 'Smartphones',
    slug: 'smartphones',
    description: 'Premium refurbished smartphones',
    parent_slug: null,
    sort_order: 1,
  },
  {
    action: 'upsert_product',
    name: 'iPhone 15 Pro',
    slug: 'iphone-15-pro',
    brand_slug: 'apple',
    category_slugs: ['smartphones'],
    description: 'Refurbished iPhone 15 Pro',
    specs: {
      display: '6.1-inch Super Retina XDR',
      chip: 'A17 Pro',
    },
    image: null,
  },
  {
    action: 'upsert_listing',
    product_slug: 'iphone-15-pro',
    sku: null,
    condition: 'premium',
    color: 'Natural Titanium',
    color_family: 'Titanium',
    storage: '128GB',
    battery_health: 95,
    landed_cost: 110000,
    retail_price: 135000,
    quantity: 1,
    listing_type: 'standard',
    status: 'draft',
    images: ['https://images.unsplash.com/photo-1695048133142-1a20484d2569'],
    ingest_mode: 'hotlink',
  },
]

export function UniversalImporter() {
  const { newType, closeOverlay } = useAdminOverlay()
  const isOpen = newType === 'pim-import'
  const onClose = () => {
    closeOverlay('new')
  }
  const [jsonPayload, setJsonPayload] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const [logs, setLogs] = useState<ImportLog[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [showLogs, setShowLogs] = useState(true)

  const handleLoadTemplate = () => {
    setJsonPayload(JSON.stringify(SAMPLE_TEMPLATE, null, 2))
    setErrorMsg(null)
  }

  const handleImport = async () => {
    setErrorMsg(null)
    setIsProcessing(true)
    setLogs([])
    setProgress({ current: 0, total: 0 })

    try {
      const parsed = JSON.parse(jsonPayload) as unknown
      const items = (Array.isArray(parsed) ? parsed : [parsed]) as ImportItem[]
      const total = items.length

      setProgress({ current: 0, total })

      for (let i = 0; i < total; i++) {
        const item = items[i]
        const rawAction = item?.action
        const rawSlug = item?.slug
        const rawSku = item?.sku
        const rawProductSlug = item?.product_slug
        const rawIdentifier = item?.identifier

        const actionName = typeof rawAction === 'string' ? rawAction : 'unknown'
        const identifier =
          (typeof rawSlug === 'string' ? rawSlug : null) ??
          (typeof rawSku === 'string' ? rawSku : null) ??
          (typeof rawProductSlug === 'string' ? rawProductSlug : null) ??
          (typeof rawIdentifier === 'string' ? rawIdentifier : null) ??
          `index-${i.toString()}`

        try {
          const result = await executePimAction(item)

          if (result.success) {
            setLogs(prev => [
              ...prev,
              {
                index: i + 1,
                action: actionName,
                identifier,
                success: true,
              },
            ])
          } else {
            setLogs(prev => [
              ...prev,
              {
                index: i + 1,
                action: actionName,
                identifier,
                success: false,
                error: result.error ?? 'Execution failed',
              },
            ])
          }
        } catch (e) {
          setLogs(prev => [
            ...prev,
            {
              index: i + 1,
              action: actionName,
              identifier,
              success: false,
              error: e instanceof Error ? e.message : 'Unknown runtime failure',
            },
          ])
        }

        setProgress(prev => ({ ...prev, current: i + 1 }))
      }
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? `JSON Compilation Syntax Error: ${e.message}`
          : 'Invalid JSON payload structure'
      )
    } finally {
      setIsProcessing(false)
    }
  }

  const successCount = logs.filter(l => l.success).length
  const failureCount = logs.filter(l => !l.success).length

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      size='4xl'
      title={
        <div className='flex items-center gap-2'>
          <TbBraces className='h-5 w-5 text-primary' />
          <span>Universal PIM Importer</span>
        </div>
      }
      footer={
        <div className='flex items-center justify-between gap-3'>
          <Button variant='ghost' onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <div className='flex items-center gap-3'>
            <Button
              variant='secondary'
              onClick={handleLoadTemplate}
              disabled={isProcessing}
            >
              Load Sample Template
            </Button>
            <Button
              variant='premium'
              onClick={() => {
                void handleImport()
              }}
              disabled={isProcessing || !jsonPayload.trim()}
              className='flex items-center gap-2'
            >
              <TbCloudUpload className='h-4 w-4' />
              <span>
                {isProcessing ? 'Processing Batch...' : 'Execute Import'}
              </span>
            </Button>
          </div>
        </div>
      }
    >
      <div className='flex flex-col gap-6'>
        <div>
          <p className='text-sm text-ink-muted leading-relaxed'>
            Load raw JSON data schemas to upsert Brands, Categories, Products,
            and Listings. Execution validates authentication, schedules media
            processing, and inserts records idempotently.
          </p>
        </div>

        {/* Input Area */}
        <div className='flex flex-col gap-2'>
          <label
            htmlFor='jsonPayload'
            className='text-sm font-semibold text-ink'
          >
            JSON Payload Array
          </label>
          <Textarea
            id='jsonPayload'
            variant='code'
            value={jsonPayload}
            onChange={e => {
              setJsonPayload(e.target.value)
            }}
            placeholder='Paste your JSON payload array here...'
            className='h-[350px] custom-scrollbar focus:ring-primary'
            disabled={isProcessing}
          />
        </div>

        {/* Compilation Error alert */}
        <AnimatePresence>
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className='rounded-2xl border border-error-bg bg-error-bg/20 p-4 text-sm text-error flex items-start gap-3'
            >
              <TbAlertTriangle className='h-5 w-5 shrink-0 mt-0.5' />
              <div>
                <h4 className='font-bold'>Compilation Error</h4>
                <p className='mt-1 leading-relaxed'>{errorMsg}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress Tracker */}
        {(isProcessing || progress.total > 0) && (
          <div className='rounded-2xl border border-border/50 bg-surface-variant/10 p-5 flex flex-col gap-4'>
            <div className='flex items-center justify-between text-sm'>
              <div className='font-medium text-ink'>
                Import Progress: {progress.current} of {progress.total} items
              </div>
              <div className='text-ink-muted'>
                {successCount} Successes / {failureCount} Failures
              </div>
            </div>

            {/* Progress bar wrapper */}
            <div className='h-2 w-full rounded-full bg-border/55 overflow-hidden'>
              <motion.div
                className='h-full bg-primary'
                initial={{ width: 0 }}
                animate={{
                  width: `${(progress.total > 0 ? (progress.current / progress.total) * 100 : 0).toString()}%`,
                }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              />
            </div>

            {/* Log Toggle */}
            <Button
              variant='ghost'
              size='sm'
              onClick={() => {
                setShowLogs(!showLogs)
              }}
              className='flex items-center gap-1.5 self-start text-xs font-semibold text-ink-muted hover:text-ink'
            >
              {showLogs ? (
                <>
                  <span>Hide Logs</span>
                  <TbChevronUp className='h-4 w-4' />
                </>
              ) : (
                <>
                  <span>Show Logs ({logs.length})</span>
                  <TbChevronDown className='h-4 w-4' />
                </>
              )}
            </Button>

            {/* Log Panel */}
            <AnimatePresence>
              {showLogs && logs.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className='overflow-hidden'
                >
                  <div className='max-h-[200px] overflow-y-auto custom-scrollbar border border-border/50 rounded-2xl bg-surface p-3 flex flex-col gap-2 font-mono text-xs'>
                    {logs.map((log, index) => (
                      <div
                        key={index}
                        className={`flex items-start gap-3 p-2 rounded-lg border ${
                          log.success
                            ? 'bg-success-bg/10 border-success/20 text-success'
                            : 'bg-error-bg/10 border-error/20 text-error'
                        }`}
                      >
                        {log.success ? (
                          <TbCheck className='h-4 w-4 shrink-0 mt-0.5' />
                        ) : (
                          <TbAlertTriangle className='h-4 w-4 shrink-0 mt-0.5' />
                        )}
                        <div className='flex-1'>
                          <span className='font-bold'>
                            [{log.action.toUpperCase()}]
                          </span>{' '}
                          <span className='text-ink-muted'>
                            {log.identifier}
                          </span>
                          {!log.success && log.error && (
                            <p className='mt-1 text-xs text-error font-sans leading-relaxed'>
                              Error: {log.error}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </GlassModal>
  )
}
