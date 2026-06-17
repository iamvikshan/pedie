'use client'

import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { Dropdown } from '@/components/ui/inputs/dropdown'
import { useState, useEffect } from 'react'
import { Textarea } from '@/components/ui/inputs/textarea'

import type {
  ListingFormProps,
  ListingDataForm,
} from '@app-types/ui/components'

const CONDITIONS = [
  'acceptable',
  'good',
  'excellent',
  'premium',
  'new',
  'for_parts',
]
const STATUSES = ['draft', 'active', 'reserved', 'sold', 'returned', 'archived']
const LISTING_TYPES = ['standard', 'preorder', 'affiliate', 'referral']

export function ListingForm({
  initialData,
  products,
  onSubmit,
  mode = 'create',
  formId,
  hideSubmitButton = false,
}: ListingFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    product_id: initialData?.product_id ?? '',
    storage: initialData?.storage ?? '',
    color: initialData?.color ?? '',
    condition: initialData?.condition ?? 'good',
    battery_health: initialData?.battery_health ?? '',
    retail_price: initialData?.retail_price ?? '',
    sale_price: initialData?.sale_price ?? '',
    landed_cost: initialData?.landed_cost ?? '',
    msrp: initialData?.msrp ?? '',
    status: initialData?.status ?? 'active',
    listing_type: initialData?.listing_type ?? 'standard',
    quantity:
      initialData?.quantity != null ? String(initialData.quantity) : '1',
    source: initialData?.source ?? '',
    source_url: initialData?.source_url ?? '',
    includes: Array.isArray(initialData?.includes)
      ? initialData.includes.join('\n')
      : '',
    notes: Array.isArray(initialData?.notes)
      ? initialData.notes.join('\n')
      : '',
    admin_notes: initialData?.admin_notes ?? '',
  })

  const [previewData, setPreviewData] = useState<{
    retail_price: number | null
    sale_price: number | null
    checkout_price: number | null
    discount_pct: number
    save_w_pedie_pct: number
    gross_margin_pct: number
    is_sale: boolean
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    const delayDebounceFn = setTimeout(() => {
      const fetchPreview = async () => {
        if (!formData.retail_price) {
          setPreviewData(null)
          return
        }

        try {
          const res = await fetch('/api/admin/listings/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              retail_price: formData.retail_price,
              sale_price: formData.sale_price,
              landed_cost: formData.landed_cost,
              msrp: formData.msrp,
            }),
            signal: controller.signal,
          })
          if (res.ok) {
            const data = (await res.json()) as {
              retail_price: number | null
              sale_price: number | null
              checkout_price: number | null
              discount_pct: number
              save_w_pedie_pct: number
              gross_margin_pct: number
              is_sale: boolean
            }
            setPreviewData(data)
          }
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return
          }
          console.error('Error fetching pricing preview:', err)
        }
      }
      void fetchPreview()
    }, 300)

    return () => {
      clearTimeout(delayDebounceFn)
      controller.abort()
    }
  }, [
    formData.retail_price,
    formData.sale_price,
    formData.landed_cost,
    formData.msrp,
  ])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]:
        type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }))
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const retailPrice = Number(formData.retail_price)
      if (isNaN(retailPrice) || retailPrice < 0) {
        throw new Error('Price must be a valid non-negative number')
      }

      const data: ListingDataForm = {
        product_id: formData.product_id,
        storage: formData.storage || null,
        color: formData.color || null,
        condition: formData.condition,
        battery_health:
          formData.battery_health !== ''
            ? Number(formData.battery_health)
            : null,
        retail_price: retailPrice,
        sale_price:
          formData.sale_price !== '' ? Number(formData.sale_price) : null,
        landed_cost:
          formData.landed_cost !== '' ? Number(formData.landed_cost) : null,
        msrp: formData.msrp !== '' ? Number(formData.msrp) : null,
        status: formData.status,
        listing_type: formData.listing_type,
        quantity: formData.quantity !== '' ? Number(formData.quantity) : 1,
        source: formData.source || null,
        source_url: formData.source_url || null,
        includes: formData.includes
          .split('\n')
          .map(item => item.trim())
          .filter(Boolean),
        notes: formData.notes
          .split('\n')
          .map(note => note.trim())
          .filter(Boolean),
        admin_notes: formData.admin_notes || null,
      }
      await onSubmit(data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      id={formId}
      onSubmit={e => {
        void handleSubmit(e)
      }}
      className='space-y-6'
    >
      {error && <Alert variant='error'>{error}</Alert>}

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        {/* Card 1: Core Specifications */}
        <div className='rounded-2xl border border-border/50 bg-surface p-6 space-y-4 shadow-sm'>
          <h3 className='text-base font-semibold text-ink border-b border-border/30 pb-2'>
            Core Specifications
          </h3>

          <div>
            <label
              htmlFor='product_id'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Product *
            </label>
            <Dropdown
              name='product_id'
              value={formData.product_id}
              onChange={value => {
                setFormData(prev => ({ ...prev, product_id: value }))
              }}
              options={products.map(p => ({ label: p.name, value: p.id }))}
              placeholder='Select a product'
              required
              disabled={mode === 'edit'}
            />
          </div>

          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='storage'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Storage
              </label>
              <Input
                id='storage'
                name='storage'
                type='text'
                value={formData.storage}
                onChange={handleChange}
                placeholder='e.g. 256GB'
              />
            </div>
            <div>
              <label
                htmlFor='color'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Color
              </label>
              <Input
                id='color'
                name='color'
                type='text'
                value={formData.color}
                onChange={handleChange}
                placeholder='e.g. Space Gray'
              />
            </div>
          </div>

          <div>
            <label
              htmlFor='condition'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Condition *
            </label>
            <Dropdown
              name='condition'
              value={formData.condition}
              onChange={value => {
                setFormData(prev => ({
                  ...prev,
                  condition: value as
                    | 'acceptable'
                    | 'good'
                    | 'excellent'
                    | 'premium'
                    | 'new'
                    | 'for_parts',
                }))
              }}
              options={CONDITIONS.map(c => ({
                label: c
                  .replace('_', ' ')
                  .replace(/\b\w/g, l => l.toUpperCase()),
                value: c,
              }))}
              placeholder='Select condition'
              required
            />
          </div>

          <div>
            <label
              htmlFor='battery_health'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Battery Health (%)
            </label>
            <Input
              id='battery_health'
              name='battery_health'
              type='number'
              min={0}
              max={100}
              value={formData.battery_health}
              onChange={handleChange}
              placeholder='e.g. 85'
            />
          </div>
        </div>

        {/* Card 2: Pricing & Margins */}
        <div className='rounded-2xl border border-border/50 bg-surface p-6 space-y-4 shadow-sm'>
          <h3 className='text-base font-semibold text-ink border-b border-border/30 pb-2'>
            Pricing & Margins
          </h3>

          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='landed_cost'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Cost (KES)
              </label>
              <Input
                id='landed_cost'
                name='landed_cost'
                type='number'
                value={formData.landed_cost}
                onChange={handleChange}
                placeholder='e.g. 8000'
              />
            </div>
            <div>
              <label
                htmlFor='retail_price'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Price (KES) *
              </label>
              <Input
                id='retail_price'
                name='retail_price'
                type='number'
                min={0}
                value={formData.retail_price}
                onChange={handleChange}
                required
                placeholder='e.g. 12000'
              />
            </div>
          </div>

          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='sale_price'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Sale Price (KES)
              </label>
              <Input
                id='sale_price'
                name='sale_price'
                type='number'
                value={formData.sale_price}
                onChange={handleChange}
                placeholder='e.g. 10000'
              />
            </div>
            <div>
              <label
                htmlFor='msrp'
                className='mb-1 block text-sm font-medium text-ink'
              >
                MSRP / Market Price (KES)
              </label>
              <Input
                id='msrp'
                name='msrp'
                type='number'
                value={formData.msrp}
                onChange={handleChange}
                placeholder='e.g. 25000'
              />
            </div>
          </div>

          <div className='mt-4 rounded-xl bg-surface-variant/30 p-4 border border-border/30 space-y-2'>
            <div className='flex items-center justify-between'>
              <span className='text-sm font-medium text-ink'>
                Live Margin Preview:
              </span>
              {previewData ? (
                <span
                  className={`font-mono text-xs px-3 py-1 rounded-full font-semibold border ${
                    previewData.gross_margin_pct >= 15
                      ? 'bg-success/10 text-success border-success/20'
                      : 'bg-error/10 text-error border-error/20'
                  }`}
                >
                  {previewData.gross_margin_pct.toFixed(2)}% Gross Margin
                </span>
              ) : (
                <span className='text-xs text-ink-muted'>
                  Awaiting values...
                </span>
              )}
            </div>

            {previewData && (
              <div className='grid grid-cols-2 gap-2 pt-2 border-t border-border/20 text-xs text-ink-muted animate-in fade-in duration-200'>
                <div>
                  Rounded Retail:{' '}
                  <span className='font-mono font-medium text-ink'>
                    KES {previewData.retail_price?.toLocaleString() ?? '-'}
                  </span>
                </div>
                <div>
                  Rounded Sale:{' '}
                  <span className='font-mono font-medium text-ink'>
                    KES {previewData.sale_price?.toLocaleString() ?? '-'}
                  </span>
                </div>
                <div>
                  Checkout Price:{' '}
                  <span className='font-mono font-medium text-ink'>
                    KES {previewData.checkout_price?.toLocaleString() ?? '-'}
                  </span>
                </div>
                <div>
                  Discount:{' '}
                  <span className='font-mono font-medium text-ink'>
                    {previewData.is_sale
                      ? String(previewData.discount_pct) + '%'
                      : 'None'}
                  </span>
                </div>
                <div className='col-span-2'>
                  Save with Pedie vs MSRP:{' '}
                  <span className='font-mono font-medium text-ink'>
                    {previewData.save_w_pedie_pct}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Inventory & Sourcing */}
        <div className='rounded-2xl border border-border/50 bg-surface p-6 space-y-4 shadow-sm'>
          <h3 className='text-base font-semibold text-ink border-b border-border/30 pb-2'>
            Inventory & Sourcing
          </h3>

          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label
                htmlFor='status'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Status *
              </label>
              <Dropdown
                name='status'
                value={formData.status}
                onChange={value => {
                  setFormData(prev => ({
                    ...prev,
                    status: value as
                      | 'draft'
                      | 'active'
                      | 'reserved'
                      | 'sold'
                      | 'returned'
                      | 'archived',
                  }))
                }}
                options={STATUSES.map(s => ({
                  label: s.charAt(0).toUpperCase() + s.slice(1),
                  value: s,
                }))}
                placeholder='Select status'
                required
              />
            </div>
            <div>
              <label
                htmlFor='quantity'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Quantity *
              </label>
              <Input
                id='quantity'
                name='quantity'
                type='number'
                min={0}
                value={formData.quantity}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor='listing_type'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Listing Type *
            </label>
            <Dropdown
              name='listing_type'
              value={formData.listing_type}
              onChange={value => {
                setFormData(prev => ({
                  ...prev,
                  listing_type: value as
                    | 'standard'
                    | 'preorder'
                    | 'affiliate'
                    | 'referral',
                }))
              }}
              options={LISTING_TYPES.map(t => ({
                label: t.charAt(0).toUpperCase() + t.slice(1),
                value: t,
              }))}
              placeholder='Select listing type'
              required
            />
          </div>

          <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
            <div>
              <label
                htmlFor='source'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Source
              </label>
              <Input
                id='source'
                name='source'
                type='text'
                value={formData.source}
                onChange={handleChange}
                placeholder='e.g. Jiji, Amazon'
              />
            </div>
            <div>
              <label
                htmlFor='source_url'
                className='mb-1 block text-sm font-medium text-ink'
              >
                Source URL
              </label>
              <Input
                id='source_url'
                name='source_url'
                type='url'
                value={formData.source_url}
                onChange={handleChange}
                placeholder='https://...'
              />
            </div>
          </div>
        </div>

        {/* Card 4: Content & Inclusions */}
        <div className='rounded-2xl border border-border/50 bg-surface p-6 space-y-4 shadow-sm'>
          <h3 className='text-base font-semibold text-ink border-b border-border/30 pb-2'>
            Content & Inclusions
          </h3>

          <div>
            <label
              htmlFor='includes'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Includes
            </label>
            <Textarea
              id='includes'
              name='includes'
              value={formData.includes}
              onChange={handleChange}
              rows={3}
              placeholder='One accessory per line'
              size='md'
            />
          </div>

          <div>
            <label
              htmlFor='notes'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Public Notes
            </label>
            <Textarea
              id='notes'
              name='notes'
              value={formData.notes}
              onChange={handleChange}
              rows={3}
              placeholder='One note per line'
              size='md'
            />
          </div>

          <div>
            <label
              htmlFor='admin_notes'
              className='mb-1 block text-sm font-medium text-ink'
            >
              Internal Admin Notes
            </label>
            <Textarea
              id='admin_notes'
              name='admin_notes'
              value={formData.admin_notes}
              onChange={handleChange}
              rows={3}
              placeholder='Private notes for admin eyes only'
              size='md'
            />
          </div>
        </div>
      </div>

      {/* Submit */}
      {!hideSubmitButton && (
        <div className='flex justify-end pt-4'>
          <Button type='submit' variant='premium' size='md' disabled={loading}>
            {loading
              ? 'Saving...'
              : mode === 'edit'
                ? 'Update Listing'
                : 'Create Listing'}
          </Button>
        </div>
      )}
    </form>
  )
}
