"use client"

import { Input } from "@/components/ui/inputs/field"
import type { BrandDataForm, BrandFormProps } from "@app-types/ui/components"
import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { slugify } from "@lib/slug"
import { useState } from "react"

import { brandCreateSchema } from "@app-types/banned/inventory"

export function BrandForm({
  initialData,
  onSubmit,
  mode = "create",
  formId,
  hideSubmitButton = false,
}: BrandFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<{
    name: string
    slug: string
    logo: string
    website: string
    sort_order: string | number
  }>({
    name: initialData?.name ?? "",
    slug: initialData?.slug ?? "",
    logo: initialData?.logo ?? "",
    website: initialData?.website ?? "",
    sort_order: initialData?.sort_order ?? 0,
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => {
      const updated = {
        ...prev,
        [name]: value,
      }
      if (name === "name" && !initialData?.id) {
        updated.slug = slugify(value)
      }
      return updated
    })
  }

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    void (async () => {
      setLoading(true)
      setError(null)
      try {
        const payload = {
          name: formData.name,
          slug: formData.slug || slugify(formData.name),
          logo: formData.logo || null,
          website: formData.website || null,
          sort_order: Number(formData.sort_order),
        }

        const validation = brandCreateSchema.safeParse(payload)
        if (!validation.success) {
          setError(
            validation.error.issues
              .map(issue => `${issue.path.join(".")}: ${issue.message}`)
              .join(", "),
          )
          setLoading(false)
          return
        }

        const data: BrandDataForm = {
          ...validation.data,
          ...(initialData?.id ? { id: initialData.id } : {}),
          ...(initialData?.is_active !== undefined
            ? { is_active: initialData.is_active }
            : {}),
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
          Slug
        </label>
        <Input
          id='slug'
          name='slug'
          type='text'
          value={formData.slug}
          onChange={handleChange}
          className='font-mono'
        />
      </div>

      {/* Logo URL */}
      <div>
        <label
          htmlFor='logo'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Logo URL
        </label>
        <Input
          id='logo'
          name='logo'
          type='text'
          value={formData.logo}
          onChange={handleChange}
          placeholder='https://...'
        />
      </div>

      {/* Website URL */}
      <div>
        <label
          htmlFor='website'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Website URL
        </label>
        <Input
          id='website'
          name='website'
          type='text'
          value={formData.website}
          onChange={handleChange}
          placeholder='https://...'
        />
      </div>

      {/* Sort Order */}
      <div>
        <label
          htmlFor='sort_order'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Sort Order
        </label>
        <Input
          id='sort_order'
          name='sort_order'
          type='number'
          value={formData.sort_order}
          onChange={handleChange}
        />
      </div>

      {/* Submit */}
      {!hideSubmitButton && (
        <Button type='submit' variant='premium' size='md' disabled={loading}>
          {loading
            ? "Saving..."
            : mode === "edit"
              ? "Update Brand"
              : "Create Brand"}
        </Button>
      )}
    </form>
  )
}
