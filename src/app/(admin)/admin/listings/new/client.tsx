'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useSourcingStore } from '@/store/sourcingStore'
import {
  extractListingsAction,
  commitStagedListingsAction,
} from '@/lib/actions/sourcing'
import { Button } from '@components/ui/button'
import { Badge } from '@components/ui/badge'
import { Dropdown } from '@components/ui/inputs/dropdown'
import { Input } from '@/components/ui/inputs/input'
import { AnimatedTabSlider } from '@/components/ui/animatedTabSlider'
import { formatKes } from '@/lib/pricing'
import {
  TbSearch,
  TbArrowLeft,
  TbTrash,
  TbDeviceFloppy,
  TbExternalLink,
  TbPencil,
  TbUpload,
} from 'react-icons/tb'
import type { ConditionGrade } from '@app-types/product'

interface ProductOption {
  id: string
  name: string
  product_slug: string
  brand_slug: string
}

const conditionOptionsMap: Record<string, { label: string; value: string }[]> =
  {
    swappa: [
      { label: 'New', value: 'new' },
      { label: 'Mint', value: 'mint' },
      { label: 'Good', value: 'good' },
      { label: 'Fair', value: 'fair' },
    ],
    backmarket: [
      { label: 'Premium', value: 'premium' },
      { label: 'Excellent', value: 'excellent' },
      { label: 'Good', value: 'good' },
      { label: 'Fair', value: 'fair' },
    ],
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

const MARKUP = 1.15
const TARGET_MARGIN = ((MARKUP - 1) / MARKUP) * 100

export function SourcingDashboard({
  activeProducts,
}: {
  activeProducts: ProductOption[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [activeMode, setActiveMode] = useState('automated')
  const [selectedSource, setSelectedSource] = useState('swappa')
  const [selectedCondition, setSelectedCondition] = useState('fair')

  const handleSourceChange = (src: string) => {
    setSelectedSource(src)
    if (src === 'swappa') setSelectedCondition('fair')
    else if (src === 'backmarket') setSelectedCondition('fair')
    else if (src === 'reebelo') setSelectedCondition('very_good')
    else if (src === 'jiji') setSelectedCondition('used')
    else if (src === 'mpb') setSelectedCondition('well_used')
  }

  const { stagedListings, addListings, removeListing, clearStaging } =
    useSourcingStore()

  const handleHunt = async (formData: FormData) => {
    setError(null)
    const selectedId = formData.get('product_id') as string
    const product = activeProducts.find(p => p.id === selectedId)

    if (product) {
      formData.append('product_slug', product.product_slug)
      formData.append('brand_slug', product.brand_slug)
    }

    startTransition(async () => {
      try {
        const result = await extractListingsAction(formData)
        if (result.success && result.listings) {
          addListings(result.listings)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred')
      }
    })
  }

  const handleManualStage = async (formData: FormData) => {
    setError(null)
    const selectedId = formData.get('product_id') as string
    const product = activeProducts.find(p => p.id === selectedId)

    if (!product) {
      setError('Product selection is required.')
      return
    }

    const title = formData.get('title') as string
    const cost_kes = Number(formData.get('cost_kes'))
    const condition = formData.get('condition') as ConditionGrade
    const storage = formData.get('storage') as string
    const color = formData.get('color') as string
    const battery_health = Number(formData.get('battery_health'))

    const price_kes = Math.round(cost_kes * MARKUP)
    const safeColor = color
      ? color.toLowerCase().replace(/\s+/g, '-')
      : 'default'
    const bucketBase =
      'https://opygpszamajcdujoslob.supabase.co/storage/v1/object/public/products-imgs'

    const payload = {
      product_id: product.id,
      product_slug: product.product_slug,
      brand_slug: product.brand_slug,
      title: title || product.name,
      condition,
      color: color || null,
      color_family: null,
      storage: storage || null,
      battery_health: battery_health || 0,
      cost_kes,
      price_kes,
      images: [
        `${bucketBase}/${product.product_slug}/${product.product_slug}-${safeColor}.jpg`,
        `${bucketBase}/${product.product_slug}/${product.product_slug}-${safeColor}-front.jpg`,
        `${bucketBase}/${product.product_slug}/${product.product_slug}-${safeColor}-back.jpg`,
      ],
      source: 'MANUAL',
      source_url: null,
      price_usd: 0,
    }

    addListings([payload])
  }

  const handleCommit = () => {
    if (stagedListings.length === 0) return

    startTransition(async () => {
      try {
        const result = await commitStagedListingsAction(stagedListings)
        if (result.success) {
          clearStaging()
          alert(`Successfully committed ${result.count} listings to Drafts.`)
          router.push('/admin/listings?view=triage')
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Failed to commit')
      }
    })
  }

  // --- STATE A: EMPTY ZUSTAND (Show Forms) ---
  if (stagedListings.length === 0) {
    const productOptions = activeProducts.map(p => ({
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

    return (
      <div className='pedie-container space-y-8 py-8'>
        <div className='flex items-center gap-4'>
          <Button
            variant='ghost'
            size='icon'
            href='/admin/listings'
            className='text-ink-muted'
          >
            <TbArrowLeft className='h-5 w-5' />
          </Button>
          <div>
            <h2 className='font-heading text-2xl font-semibold text-ink'>
              Sourcing Hub
            </h2>
            <p className='text-sm text-ink-muted'>
              Extract and ingest inventory data
            </p>
          </div>
        </div>

        <div className='flex justify-center mb-6'>
          <AnimatedTabSlider
            tabs={[
              { id: 'automated', label: 'Automated Hunt' },
              { id: 'manual', label: 'Manual Entry' },
            ]}
            activeTabId={activeMode}
            onTabChange={setActiveMode}
            className='w-full max-w-sm'
          />
        </div>

        <div className='mx-auto max-w-5xl'>
          {activeMode === 'automated' && (
            <div className='mx-auto max-w-2xl'>
              <section className='glass rounded-3xl p-8'>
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

                <form action={handleHunt} className='flex flex-col gap-5'>
                  <div className='flex flex-col gap-2'>
                    <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                      Target Product
                    </label>
                    <Dropdown
                      name='product_id'
                      options={productOptions}
                      required
                    />
                  </div>
                  <div className='flex flex-col gap-2'>
                    <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                      Marketplace
                    </label>
                    <Dropdown
                      name='source'
                      options={sourceOptions}
                      value={selectedSource}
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
                      options={conditionOptionsMap[selectedSource] || []}
                      value={selectedCondition}
                      onChange={setSelectedCondition}
                      required
                    />
                  </div>
                  {error && (
                    <p className='text-sm font-medium text-error'>{error}</p>
                  )}
                  <Button
                    type='submit'
                    variant='premium'
                    className='mt-4'
                    status={isPending ? 'loading' : 'idle'}
                    loadingText='Extracting...'
                  >
                    Execute Scrape Pipeline
                  </Button>
                </form>
              </section>
            </div>
          )}

          {activeMode === 'manual' && (
            <div className='grid gap-6 lg:grid-cols-2'>
              <section className='glass rounded-3xl p-8'>
                <div className='mb-6 flex items-center gap-3 text-ink'>
                  <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary/10'>
                    <TbPencil className='h-5 w-5 text-primary' />
                  </div>
                  <div>
                    <h3 className='font-heading text-lg font-semibold'>
                      Manual Entry
                    </h3>
                    <p className='text-xs text-ink-muted'>
                      Direct insertion into the staging pipeline
                    </p>
                  </div>
                </div>

                <form
                  action={handleManualStage}
                  className='flex flex-col gap-5'
                >
                  <div>
                    <label className='mb-1 block text-sm font-medium text-ink'>
                      Target Product
                    </label>
                    <Dropdown
                      name='product_id'
                      options={productOptions}
                      required
                    />
                  </div>

                  <div>
                    <label className='mb-1 block text-sm font-medium text-ink'>
                      Title
                    </label>
                    <Input
                      name='title'
                      placeholder='e.g. iPhone 15 Pro Max - Unlocked'
                      required
                    />
                  </div>

                  <div className='grid grid-cols-2 gap-4'>
                    <div>
                      <label className='mb-1 block text-sm font-medium text-ink'>
                        Cost KES
                      </label>
                      <Input name='cost_kes' type='number' required />
                    </div>
                    <div>
                      <label className='mb-1 block text-sm font-medium text-ink'>
                        Condition
                      </label>
                      <Dropdown
                        name='condition'
                        options={[
                          { label: 'Premium', value: 'premium' },
                          { label: 'Excellent', value: 'excellent' },
                          { label: 'Good', value: 'good' },
                          { label: 'Acceptable', value: 'acceptable' },
                        ]}
                        defaultValue='good'
                        required
                      />
                    </div>
                    <div>
                      <label className='mb-1 block text-sm font-medium text-ink'>
                        Storage
                      </label>
                      <Input name='storage' placeholder='e.g. 256GB' />
                    </div>
                    <div>
                      <label className='mb-1 block text-sm font-medium text-ink'>
                        Color
                      </label>
                      <Input name='color' placeholder='e.g. Natural Titanium' />
                    </div>
                    <div>
                      <label className='mb-1 block text-sm font-medium text-ink'>
                        Battery Health
                      </label>
                      <Input
                        name='battery_health'
                        type='number'
                        placeholder='e.g. 95'
                      />
                    </div>
                  </div>

                  {error && (
                    <p className='text-sm font-medium text-error'>{error}</p>
                  )}

                  <Button type='submit' variant='premium' className='mt-4'>
                    Stage Manual Entry
                  </Button>
                </form>
              </section>

              <section className='glass rounded-3xl p-8 opacity-50 transition-opacity hover:opacity-100'>
                <div className='mb-6 flex items-center gap-3 text-ink'>
                  <div className='flex h-10 w-10 items-center justify-center rounded-full bg-info-bg'>
                    <TbUpload className='h-5 w-5 text-info' />
                  </div>
                  <div>
                    <h3 className='font-heading text-lg font-semibold'>
                      Bulk CSV Import
                    </h3>
                    <p className='text-xs text-ink-muted'>
                      Ingest supplier spreadsheets directly
                    </p>
                  </div>
                </div>
                <div className='flex h-40 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-surface-variant/30'>
                  <span className='text-sm font-medium text-ink-muted'>
                    gl future vik, ciao :)
                  </span>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    )
  }

  // --- STATE B: POPULATED ZUSTAND (Show Staging Grid) ---
  return (
    <div className='pedie-container space-y-6 py-8'>
      <div className='flex items-center justify-between'>
        <div className='flex items-center gap-4'>
          <Button
            variant='ghost'
            size='icon'
            onClick={clearStaging}
            className='text-ink-muted hover:text-error'
          >
            <TbArrowLeft className='h-5 w-5' />
          </Button>
          <h2 className='font-heading text-2xl font-semibold text-ink'>
            Staging Area
          </h2>
          <Badge variant='info'>{stagedListings.length} Pending</Badge>
        </div>
        <div className='flex items-center gap-3'>
          <Button
            variant='secondary'
            onClick={clearStaging}
            disabled={isPending}
          >
            Discard All
          </Button>
          <Button
            variant='premium'
            onClick={handleCommit}
            status={isPending ? 'loading' : 'idle'}
            loadingText='Committing...'
            className='gap-2'
          >
            <TbDeviceFloppy className='h-4 w-4' />
            Commit to Database
          </Button>
        </div>
      </div>

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {stagedListings.map(listing => {
          const margin =
            listing.price_kes > 0
              ? ((listing.price_kes - listing.cost_kes) / listing.price_kes) *
                100
              : 0

          return (
            <div
              key={listing.id}
              className='glass flex flex-col gap-3 rounded-3xl p-5'
            >
              <div className='flex items-start justify-between'>
                <div className='flex flex-col pr-4'>
                  <span
                    className='font-medium text-ink line-clamp-2 leading-tight'
                    title={listing.title}
                  >
                    {listing.title}
                  </span>
                  <div className='mt-1 flex items-center gap-2'>
                    <span className='text-xs font-semibold uppercase tracking-wider text-primary'>
                      {listing.source}
                    </span>
                    {listing.source_url && (
                      <a
                        href={listing.source_url}
                        target='_blank'
                        rel='noreferrer'
                        title='View original listing'
                        className='text-ink-muted transition-colors hover:text-primary'
                      >
                        <TbExternalLink className='h-3.5 w-3.5' />
                      </a>
                    )}
                  </div>
                </div>
                <Button
                  variant='ghost'
                  size='icon'
                  onClick={() => removeListing(listing.id)}
                  className='-mt-1 -mr-1 shrink-0 text-ink-muted hover:bg-error-bg hover:text-error'
                >
                  <TbTrash className='h-4 w-4' />
                </Button>
              </div>

              <div className='mt-2 grid grid-cols-2 gap-2 text-sm'>
                <div className='flex flex-col rounded-xl bg-surface-variant/50 p-2.5'>
                  <span className='text-[10px] font-bold uppercase text-ink-muted'>
                    Variant
                  </span>
                  <span className='font-medium text-ink capitalize'>
                    {listing.color_family || listing.color || 'No Color'} /{' '}
                    {listing.storage || '?'}
                  </span>
                </div>
                <div className='flex flex-col rounded-xl bg-surface-variant/50 p-2.5'>
                  <span className='text-[10px] font-bold uppercase text-ink-muted'>
                    Condition
                  </span>
                  <span className='font-medium text-ink capitalize'>
                    {listing.condition}
                  </span>
                </div>
              </div>

              {/* Enhanced Pricing Breakdown & Margin Indicator */}
              <div className='mt-2 flex flex-col gap-3 border-t border-border/50 pt-4'>
                <div className='flex items-end justify-between'>
                  <div className='flex flex-col gap-1'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Source
                    </span>
                    <span className='font-mono text-xs font-medium text-ink-muted'>
                      ${listing.price_usd?.toFixed(2) || '0.00'}
                    </span>
                  </div>
                  <div className='flex flex-col items-end gap-1'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Landed Cost
                    </span>
                    <span className='font-mono text-xs text-ink-muted line-through'>
                      {formatKes(listing.cost_kes)}
                    </span>
                  </div>
                </div>

                <div className='flex items-center justify-between rounded-xl bg-surface-variant/30 p-2.5'>
                  <div className='flex flex-col'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Effective Price
                    </span>
                    <span className='font-mono font-bold text-ink'>
                      {formatKes(listing.price_kes)}
                    </span>
                  </div>
                  <Badge
                    variant={
                      margin >= TARGET_MARGIN - 0.5 ? 'success' : 'warning'
                    }
                    size='sm'
                  >
                    {margin.toFixed(1)}% Margin
                  </Badge>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
