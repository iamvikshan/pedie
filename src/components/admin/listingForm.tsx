'use client'

import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { Dropdown } from '@/components/ui/inputs/dropdown'
import { Checkbox } from '@/components/ui/inputs/checkbox'
import { useState } from 'react'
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
const STATUSES = ['active', 'reserved', 'sold']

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
    price_kes: initialData?.price_kes ?? '',
    sale_price_kes: initialData?.sale_price_kes ?? '',
    cost_kes: initialData?.cost_kes ?? '',
    status: initialData?.status ?? 'active',
    is_featured: initialData?.is_featured ?? false,
    source: initialData?.source ?? '',
    source_id: initialData?.source_id ?? '',
    source_url: initialData?.source_url ?? '',
    warranty_months: initialData?.warranty_months ?? '',
    attributes: initialData?.attributes
      ? JSON.stringify(initialData.attributes, null, 2)
      : '',
    includes: Array.isArray(initialData?.includes)
      ? initialData.includes.join('\n')
      : (initialData?.includes ?? ''),
    notes: Array.isArray(initialData?.notes)
      ? initialData.notes.join('\n')
      : (initialData?.notes ?? ''),
    admin_notes: initialData?.admin_notes ?? '',
  })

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const priceKes = Number(formData.price_kes)
      if (isNaN(priceKes) || priceKes < 0) {
        throw new Error('Price must be a valid non-negative number')
      }

      let parsedAttributes: Record<string, unknown> | null = null
      if (formData.attributes.trim()) {
        try {
          parsedAttributes = JSON.parse(formData.attributes) as Record<
            string,
            unknown
          >
        } catch {
          throw new Error('Attributes must be valid JSON')
        }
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
        price_kes: priceKes,
        sale_price_kes:
          formData.sale_price_kes !== ''
            ? Number(formData.sale_price_kes)
            : null,
        cost_kes: formData.cost_kes !== '' ? Number(formData.cost_kes) : null,
        status: formData.status,
        is_featured: formData.is_featured,
        source: formData.source || null,
        source_id: formData.source_id || null,
        source_url: formData.source_url || null,
        warranty_months:
          formData.warranty_months !== ''
            ? Number(formData.warranty_months)
            : null,
        attributes: parsedAttributes,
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
    <form id={formId} onSubmit={handleSubmit} className='space-y-6'>
      {error && <Alert variant='error'>{error}</Alert>}
      {/* Product Select */}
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
        />
      </div>

      {/* Storage & Color row */}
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
          />
        </div>
      </div>

      {/* Source details */}
      <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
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
          />
        </div>
        <div>
          <label
            htmlFor='source_id'
            className='mb-1 block text-sm font-medium text-ink'
          >
            Source ID
          </label>
          <Input
            id='source_id'
            name='source_id'
            type='text'
            value={formData.source_id}
            onChange={handleChange}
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
          />
        </div>
      </div>

      {/* Condition */}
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
            label: c.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
            value: c,
          }))}
          placeholder='Select condition'
          required
        />
      </div>

      {/* Battery Health */}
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
        />
      </div>

      {/* Price */}
      <div>
        <label
          htmlFor='price_kes'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Price (KES) *
        </label>
        <Input
          id='price_kes'
          name='price_kes'
          type='number'
          min={0}
          value={formData.price_kes}
          onChange={handleChange}
          required
        />
      </div>

      {/* Sale Price & Cost */}
      <div className='grid grid-cols-2 gap-4'>
        <div>
          <label
            htmlFor='sale_price_kes'
            className='mb-1 block text-sm font-medium text-ink'
          >
            Sale Price (KES)
          </label>
          <Input
            id='sale_price_kes'
            name='sale_price_kes'
            type='number'
            value={formData.sale_price_kes}
            onChange={handleChange}
          />
        </div>
        <div>
          <label
            htmlFor='cost_kes'
            className='mb-1 block text-sm font-medium text-ink'
          >
            Cost (KES)
          </label>
          <Input
            id='cost_kes'
            name='cost_kes'
            type='number'
            value={formData.cost_kes}
            onChange={handleChange}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor='warranty_months'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Warranty (months)
        </label>
        <Input
          id='warranty_months'
          name='warranty_months'
          type='number'
          min={0}
          value={formData.warranty_months}
          onChange={handleChange}
        />
      </div>

      {/* Status */}
      <div>
        <label
          htmlFor='status'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Status
        </label>
        <Dropdown
          name='status'
          value={formData.status}
          onChange={value => {
            setFormData(prev => ({
              ...prev,
              status: value as
                | 'active'
                | 'reserved'
                | 'sold'
                | 'archived'
                | 'draft'
                | 'returned',
            }))
          }}
          options={STATUSES.map(s => ({
            label: s.charAt(0).toUpperCase() + s.slice(1),
            value: s,
          }))}
          placeholder='Select status'
        />
      </div>

      {/* Checkboxes */}
      <div className='flex gap-6'>
        <div className='flex items-center gap-2 text-sm text-ink'>
          <Checkbox
            name='is_featured'
            checked={formData.is_featured}
            onChange={handleChange}
          />
          <span>Featured</span>
        </div>
      </div>

      {/* Includes */}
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
          placeholder='One item per line'
          size='md'
        />
      </div>

      {/* Notes */}
      <div>
        <label
          htmlFor='notes'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Notes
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
          Admin Notes
        </label>
        <Textarea
          id='admin_notes'
          name='admin_notes'
          value={formData.admin_notes}
          onChange={handleChange}
          rows={3}
          size='md'
        />
      </div>

      <div>
        <label
          htmlFor='attributes'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Attributes (JSON)
        </label>
        <Textarea
          id='attributes'
          name='attributes'
          value={formData.attributes}
          onChange={handleChange}
          rows={6}
          size='md'
          variant='code'
        />
      </div>

      {/* Submit */}
      {!hideSubmitButton && (
        <Button type='submit' variant='premium' size='md' disabled={loading}>
          {loading
            ? 'Saving...'
            : mode === 'edit'
              ? 'Update Listing'
              : 'Create Listing'}
        </Button>
      )}
    </form>
  )
}
