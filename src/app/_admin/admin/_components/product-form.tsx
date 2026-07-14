"use client"

import { Dropdown } from "@/components/ui/inputs/dropdown"
import { Input } from "@/components/ui/inputs/field"
import { Textarea } from "@/components/ui/inputs/textarea"
import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { productSlug } from "@lib/slug"
import { useState } from "react"

import type {
  ProductDataForm,
  ProductFormProps,
} from "@app-types/ui/components"

import { productCreateSchema } from "@app-types/banned/inventory"

function parseSpecValue(value: string): unknown {
  const trimmed = value.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    return trimmed
  }
}

export function ProductForm({
  initialData,
  brands,
  categories,
  onSubmit,
  mode = "create",
  formId,
  hideSubmitButton = false,
}: ProductFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    brand_id: initialData?.brand_id ?? "",
    name: initialData?.name ?? "",
    slug: initialData?.slug ?? "",
    category_id: initialData?.category_id ?? "",
    description: initialData?.description ?? "",
    image: initialData?.image ?? "",
  })
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(() => {
    if (initialData?.specs && typeof initialData.specs === "object") {
      return Object.entries(initialData.specs).map(([k, v]) => ({
        key: k,
        value: String(v),
      }))
    }
    return [{ key: "", value: "" }]
  })

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target
    setFormData(prev => {
      const updated = { ...prev, [name]: value }
      // Auto-generate slug when brand or name changes
      if ((name === "brand_id" || name === "name") && !initialData?.id) {
        const brandId = name === "brand_id" ? value : prev.brand_id
        const productName = name === "name" ? value : prev.name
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
    field: "key" | "value",
    value: string,
  ) => {
    setSpecs(prev => {
      const updated = [...prev]
      const currentSpec = updated[index]
      if (currentSpec) {
        updated[index] = { ...currentSpec, [field]: value }
      }
      return updated
    })
  }

  const addSpec = () => {
    setSpecs(prev => [...prev, { key: "", value: "" }])
  }
  const removeSpec = (index: number) => {
    setSpecs(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    void (async () => {
      setLoading(true)
      setError(null)
      try {
        const specsObj: Record<string, unknown> = {}
        specs.forEach(item => {
          if (item.key.trim() && item.value.trim()) {
            specsObj[item.key.trim()] = parseSpecValue(item.value)
          }
        })
        const payload = {
          brand_id: formData.brand_id,
          name: formData.name,
          slug: formData.slug,
          category_id: formData.category_id || null,
          description: formData.description || null,
          image: formData.image || null,
          specs: Object.keys(specsObj).length > 0 ? specsObj : null,
        }

        const validation = productCreateSchema.safeParse(payload)
        if (!validation.success) {
          setError(
            validation.error.issues
              .map(issue => `${issue.path.join(".")}: ${issue.message}`)
              .join(", "),
          )
          setLoading(false)
          return
        }

        const data: ProductDataForm = {
          ...validation.data,
          ...(initialData?.id ? { id: initialData.id } : {}),
          ...(initialData?.is_active !== undefined
            ? { is_active: initialData.is_active }
            : {}),
          category_id: formData.category_id || null,
        }
        await onSubmit(data)
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "An unexpected error occurred",
        )
      } finally {
        setLoading(false)
      }
    })()
  }

  return (
    <form id={formId} onSubmit={handleSubmit} className='space-y-6'>
      {error && <Alert variant='error'>{error}</Alert>}
      {/* Brand */}
      <div>
        <label
          htmlFor='brand_id'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Brand *
        </label>
        <Dropdown
          name='brand_id'
          value={formData.brand_id}
          onChange={value => {
            setFormData(prev => {
              const updated = { ...prev, brand_id: value }
              if (!initialData?.id) {
                const brandName = brands.find(brand => brand.id === value)?.name
                if (brandName && prev.name) {
                  updated.slug = productSlug(brandName, prev.name)
                }
              }
              return updated
            })
          }}
          options={brands.map(brand => ({
            label: brand.name,
            value: brand.id,
          }))}
          placeholder='Select a brand'
          required
        />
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
        <Dropdown
          name='category_id'
          value={formData.category_id}
          onChange={value => {
            setFormData(prev => ({ ...prev, category_id: value }))
          }}
          options={categories.map(c => ({ label: c.name, value: c.id }))}
          placeholder='No category'
        />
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
              onChange={e => {
                handleSpecChange(index, "key", e.target.value)
              }}
              placeholder='Spec (e.g. chip, os)'
              className='w-1/2'
            />
            <Input
              type='text'
              value={spec.value}
              onChange={e => {
                handleSpecChange(index, "value", e.target.value)
              }}
              placeholder='Value (e.g. A17 Pro, iOS)'
              className='w-1/2'
            />
            {specs.length > 1 && (
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() => {
                  removeSpec(index)
                }}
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
      {!hideSubmitButton && (
        <Button type='submit' variant='premium' size='md' disabled={loading}>
          {loading
            ? "Saving..."
            : mode === "edit"
              ? "Update Product"
              : "Create Product"}
        </Button>
      )}
    </form>
  )
}
