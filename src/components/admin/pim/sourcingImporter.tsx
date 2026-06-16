'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { GlassModal } from '@/components/ui/glassModal'
import { Button } from '@/components/ui/button'
import { Dropdown } from '@/components/ui/inputs/dropdown'
import { Input } from '@/components/ui/inputs/input'
import {
  TelemetryTerminal,
  type TerminalLog,
} from '@/components/ui/telemetryTerminal'
import { extractListingsAction } from '@/lib/actions/sourcing'
import { useSourcingStore } from '@/store/sourcingStore'
import { type SourcingProduct } from '@/lib/data/admin/inventory'
import { TbRadar, TbAlertTriangle, TbSearch } from 'react-icons/tb'

export type SourcingImporterProps = {
  isOpen: boolean
  onClose: () => void
  products: SourcingProduct[]
}

const conditionOptionsMap: Record<string, { label: string; value: string }[]> =
  {
    swappa: [
      { label: 'New', value: 'new' },
      { label: 'Mint', value: 'mint' },
      { label: 'Good', value: 'good' },
      { label: 'Fair', value: 'fair' },
    ],
    backmarket: [{ label: 'Default Variant (Auto)', value: 'default' }],
    reebelo: [
      { label: 'Premium', value: 'premium' },
      { label: 'Excellent', value: 'excellent' },
      { label: 'Very Good', value: 'very_good' },
      { label: 'Good', value: 'good' },
    ],
    jiji: [
      { label: 'New', value: 'new' },
      { label: 'Refurbished', value: 'refurbished' },
      { label: 'Used', value: 'used' },
    ],
    mpb: [
      { label: 'Like New', value: 'like_new' },
      { label: 'Excellent', value: 'excellent' },
      { label: 'Good', value: 'good' },
      { label: 'Well Used', value: 'well_used' },
      { label: 'Heavily Used', value: 'heavily_used' },
      { label: 'Spares and Repairs', value: 'spares_and_repairs' },
    ],
  }

export function SourcingImporter({
  isOpen,
  onClose,
  products,
}: SourcingImporterProps) {
  const router = useRouter()
  const [view, setView] = useState<'setup' | 'hunting' | 'done'>('setup')
  const [logs, setLogs] = useState<TerminalLog[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [source, setSource] = useState('swappa')
  const [productId, setProductId] = useState('')
  const [condition, setCondition] = useState('fair')
  const [customUrl, setCustomUrl] = useState('')

  const { stagedListings, addListings, clearStaging } = useSourcingStore()

  const handleReset = () => {
    setLogs([])
    setErrorMsg(null)
    setProductId('')
    setSource('swappa')
    setCondition('fair')
    setCustomUrl('')
    setView('setup')
  }

  const handleClose = () => {
    if (stagedListings.length > 0) {
      const confirmDiscard = window.confirm(
        'You have uncommitted items in staging. Discard them?'
      )
      if (confirmDiscard) {
        clearStaging()
        handleReset()
        onClose()
      }
    } else {
      handleReset()
      onClose()
    }
  }

  const handleSourceChange = (src: string) => {
    setSource(src)
    if (src === 'swappa') setCondition('fair')
    else if (src === 'backmarket') setCondition('default')
    else if (src === 'reebelo') setCondition('very_good')
    else if (src === 'jiji') setCondition('used')
    else if (src === 'mpb') setCondition('well_used')
  }

  const selectedProduct = products.find(p => p.id === productId)

  const handleSubmit = async (formData: FormData) => {
    if (!selectedProduct) {
      setErrorMsg('Selected product is no longer available')
      return
    }
    setErrorMsg(null)
    setView('hunting')

    const log1: TerminalLog = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      stage: 'INIT',
      status: 'info',
      message: 'Booting Firecrawl Sourcing Engine...',
    }
    setLogs([log1])

    await new Promise(res => setTimeout(res, 500))

    const log2: TerminalLog = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      stage: 'RESOLVE',
      status: 'info',
      message: `Resolving targets for ${source.toUpperCase()}...`,
    }
    setLogs(prev => [...prev, log2])

    await new Promise(res => setTimeout(res, 500))

    const log3: TerminalLog = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      stage: 'SCRAPE',
      status: 'info',
      message: 'Deploying Firecrawl scraper on target marketplace...',
    }
    setLogs(prev => [...prev, log3])

    try {
      const result = await extractListingsAction(formData)

      if (result.success) {
        addListings(result.listings)
        const successLog: TerminalLog = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          stage: 'EXTRACT',
          status: 'success',
          message: `Successfully extracted ${result.listings.length.toString()} listings from ${result.telemetry.targetUrl}`,
          metadata: result.telemetry.rawResponse ?? undefined,
        }
        setLogs(prev => [...prev, successLog])
      } else {
        const errorLog: TerminalLog = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          stage: 'EXTRACT',
          status: 'error',
          message: result.error || 'Extraction failed',
          metadata: result.telemetry.rawResponse ?? undefined,
        }
        setLogs(prev => [...prev, errorLog])
        setErrorMsg(result.error)
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'An unexpected error occurred'
      setErrorMsg(msg)
      const fatalLog: TerminalLog = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        stage: 'FATAL',
        status: 'error',
        message: msg,
      }
      setLogs(prev => [...prev, fatalLog])
    } finally {
      setView('done')
    }
  }

  const productOptions = products.map(p => ({
    label: p.name,
    value: p.id,
  }))

  const sourceOptions = [
    { label: 'Swappa (US)', value: 'swappa' },
    { label: 'BackMarket (US)', value: 'backmarket' },
    { label: 'Reebelo (US)', value: 'reebelo' },
    { label: 'Jiji (KE)', value: 'jiji' },
    { label: 'MPB (US/Camera)', value: 'mpb' },
  ]

  const getFooter = () => {
    switch (view) {
      case 'setup':
        return (
          <div className='flex items-center justify-between w-full'>
            <Button variant='ghost' onClick={handleClose} type='button'>
              Cancel
            </Button>
            <Button
              type='submit'
              form='sourcing-hunt-form'
              variant='premium'
              disabled={!productId}
            >
              Execute Sourcing Hunt
            </Button>
          </div>
        )
      case 'hunting':
        return (
          <div className='flex justify-end w-full'>
            <Button
              variant='premium'
              status='loading'
              loadingText='Scraping and analyzing listings...'
              className='w-full md:w-auto'
            />
          </div>
        )
      case 'done':
        return (
          <div className='flex justify-end gap-3 w-full'>
            <Button
              variant='ghost'
              onClick={() => {
                clearStaging()
                handleReset()
                onClose()
              }}
            >
              Discard
            </Button>
            <Button variant='outline' onClick={handleReset}>
              Hunt Again
            </Button>
            <Button
              variant='premium'
              onClick={() => {
                router.push('/admin/new/drafts')
                handleReset()
                onClose()
              }}
            >
              View Drafts
            </Button>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={handleClose}
      size='4xl'
      title={
        <div className='flex items-center gap-2'>
          <TbRadar className='h-5 w-5 text-primary' />
          <span>Autonomous Sourcing Hunt</span>
        </div>
      }
      footer={getFooter()}
    >
      <div className='flex flex-col gap-6'>
        <div>
          <p className='text-sm text-ink-muted leading-relaxed'>
            Deploy autonomous Firecrawl scraper pipelines targeting dynamic
            listings and pricing on global standard channels. Results are loaded
            directly into the local listings staging workspace.
          </p>
        </div>

        <AnimatePresence mode='wait'>
          {view === 'setup' && (
            <motion.div
              key='setup'
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <section className='glass rounded-3xl p-8'>
                {/* Visual Header shell */}
                <div className='mb-6 flex items-center gap-3 text-ink'>
                  <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary/10'>
                    <TbSearch className='h-5 w-5 text-primary' />
                  </div>
                  <div>
                    <h3 className='font-heading text-lg font-semibold'>
                      Automated Hunt
                    </h3>
                    <p className='text-xs text-ink-muted'>
                      AI-powered extraction from live marketplaces
                    </p>
                  </div>
                </div>

                <form
                  id='sourcing-hunt-form'
                  action={handleSubmit}
                  className='flex flex-col gap-5'
                >
                  <div className='flex flex-col gap-2'>
                    <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                      Target Product
                    </label>
                    <Dropdown
                      name='product_id'
                      options={productOptions}
                      value={productId}
                      onChange={setProductId}
                      required
                    />
                  </div>

                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <div className='flex flex-col gap-2'>
                      <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                        Marketplace Source
                      </label>
                      <Dropdown
                        name='source'
                        options={sourceOptions}
                        value={source}
                        onChange={handleSourceChange}
                        required
                      />
                    </div>

                    <div className='flex flex-col gap-2'>
                      <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                        Target Condition
                      </label>
                      <Dropdown
                        name='condition'
                        options={conditionOptionsMap[source] ?? []}
                        value={condition}
                        onChange={setCondition}
                        required
                      />
                    </div>
                  </div>

                  <div className='flex flex-col gap-2'>
                    <label className='text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center justify-between'>
                      <span>Custom Scrape URL (Optional)</span>
                      <span className='text-[10px] lowercase font-normal italic text-ink-muted/80'>
                        overrides auto-constructed target url
                      </span>
                    </label>
                    <Input
                      type='url'
                      name='custom_url'
                      value={customUrl}
                      onChange={e => {
                        setCustomUrl(e.target.value)
                      }}
                      placeholder='https://jiji.co.ke/nairobi/...'
                      className='w-full'
                    />
                  </div>

                  {/* Hidden inputs using Custom input primitive for absolute compliance */}
                  <Input
                    type='hidden'
                    name='product_slug'
                    value={selectedProduct?.product_slug ?? ''}
                    className='hidden'
                  />
                  <Input
                    type='hidden'
                    name='brand_slug'
                    value={selectedProduct?.brand_slug ?? ''}
                    className='hidden'
                  />
                </form>
              </section>
            </motion.div>
          )}

          {view === 'hunting' && (
            <motion.div
              key='hunting'
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className='flex flex-col gap-4'
            >
              <TelemetryTerminal logs={logs} isProcessing={true} />
            </motion.div>
          )}

          {view === 'done' && (
            <motion.div
              key='done'
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className='flex flex-col gap-4'
            >
              <TelemetryTerminal logs={logs} isProcessing={false} />

              {errorMsg && (
                <div className='rounded-2xl border border-error/20 bg-error/10 p-4 text-sm text-error flex items-start gap-3'>
                  <TbAlertTriangle className='h-5 w-5 shrink-0 mt-0.5' />
                  <div>
                    <h4 className='font-bold'>Extraction Error</h4>
                    <p className='text-xs mt-1 text-error/90'>{errorMsg}</p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GlassModal>
  )
}
