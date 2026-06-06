'use client'

import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { Select } from '@/components/ui/inputs/select'
import { Textarea } from '@/components/ui/inputs/textarea'
import { productSlug } from '@lib/slug'
import { useState } from 'react'

import type { ProductFormProps } from '@app-types/ui/components'

export function ProductForm({
  initialData,
  brands,
  categories,
  onSubmit,
}: ProductFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    brand_id: initialData?.brand_id ?? '',
    name: initialData?.name ?? '',
    slug: initialData?.slug ?? '',
    category_id: initialData?.category_id ?? '',
    description: initialData?.description ?? '',
    image: initialData?.image ?? '',
  })
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>(
    () => {
      if (initialData?.specs && typeof initialData.specs === 'object') {
        return Object.entries(initialData.specs).map(([k, v]) => ({
          key: k,
          value: String(v ?? ''),
        }))
      }
      return [{ key: '', value: '' }]
    }
  )

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target
    setFormData(prev => {
      const updated = { ...prev, [name]: value }
      // Auto-generate slug when brand or name changes
      if ((name === 'brand_id' || name === 'name') && !initialData?.id) {
        const brandId = name === 'brand_id' ? value : prev.brand_id
        const productName = name === 'name' ? value : prev.name
        const brandName = brands.find(brand => brand.id === brandId)?.name
        if (brandName && productName) {
          updated.slug = productSlug(brandName, productName)
        }
      }
      return updated
    })
  }

  const handleSpecChange = (
    index: number,
    field: 'key' | 'value',
    value: string
  ) => {
    setSpecs(prev => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const addSpec = () => setSpecs(prev => [...prev, { key: '', value: '' }])
  const removeSpec = (index: number) =>
    setSpecs(prev => prev.filter((_, i) => i !== index))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const specsObj: Record<string, string> = {}
      specs.forEach(item => {
        if (item.key.trim() && item.value.trim()) {
          specsObj[item.key.trim()] = item.value.trim()
        }
      })
      const data: Record<string, unknown> = {
        ...formData,
        category_id: formData.category_id || null,
        specs: specsObj,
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
    <form onSubmit={handleSubmit} className='space-y-6'>
      {error && <Alert variant='error'>{error}</Alert>}
      {/* Brand */}
      <div>
        <label
          htmlFor='brand_id'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Brand *
        </label>
        <Select
          id='brand_id'
          name='brand_id'
          value={formData.brand_id}
          onChange={handleChange}
          required
        >
          <option value=''>Select a brand</option>
          {brands.map(brand => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </Select>
      </div>

      {/* Name */}
      <div>
        <label
          htmlFor='name'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Name *
        </label>
        <Input
          id='name'
          name='name'
          type='text'
          value={formData.name}
          onChange={handleChange}
          required
        />
      </div>

      {/* Slug */}
      <div>
        <label
          htmlFor='slug'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Slug *
        </label>
        <Input
          id='slug'
          name='slug'
          type='text'
          value={formData.slug}
          onChange={handleChange}
          required
          className='font-mono'
        />
      </div>

      {/* Category */}
      <div>
        <label
          htmlFor='category_id'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Category
        </label>
        <Select
          id='category_id'
          name='category_id'
          value={formData.category_id}
          onChange={handleChange}
        >
          <option value=''>No category</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor='description'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Description
        </label>
        <Textarea
          id='description'
          name='description'
          value={formData.description}
          onChange={handleChange}
          rows={4}
          size='md'
        />
      </div>

      {/* Hero Image URL */}
      <div>
        <label
          htmlFor='image'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Hero Image URL
        </label>
        <Input
          id='image'
          name='image'
          type='text'
          value={formData.image}
          onChange={handleChange}
          placeholder='e.g. https://example.com/image.jpg'
        />
      </div>

      {/* Specifications */}
      <div className='space-y-4'>
        <label className='block text-sm font-medium text-ink'>
          Technical Specifications
        </label>
        {specs.map((spec, index) => (
          <div key={index} className='flex gap-2 items-center'>
            <Input
              type='text'
              value={spec.key}
              onChange={e => handleSpecChange(index, 'key', e.target.value)}
              placeholder='Spec (e.g. chip, os)'
              className='w-1/2'
            />
            <Input
              type='text'
              value={spec.value}
              onChange={e => handleSpecChange(index, 'value', e.target.value)}
              placeholder='Value (e.g. A17 Pro, iOS)'
              className='w-1/2'
            />
            {specs.length > 1 && (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() => removeSpec(index)}
                className='text-error hover:underline shrink-0 font-bold text-sm'
              >
                Remove
              </Button>
            )}
          </div>
        ))}
        <Button
          type='button'
          variant='ghost'
          size='sm'
          onClick={addSpec}
          className='text-primary hover:underline block font-bold text-sm'
        >
          + Add Specification
        </Button>
      </div>

      {/* Submit */}
      <Button type='submit' variant='premium' size='md' disabled={loading}>
        {loading
          ? 'Saving...'
          : initialData?.id
            ? 'Update Product'
            : 'Create Product'}
      </Button>
    </form>
  )
}
