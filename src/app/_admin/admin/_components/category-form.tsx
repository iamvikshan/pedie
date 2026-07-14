"use client"

import { Dropdown } from "@/components/ui/inputs/dropdown"
import { Input } from "@/components/ui/inputs/field"
import type {
  CategoryDataForm,
  CategoryFormProps,
} from "@app-types/ui/components"
import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { slugify } from "@lib/slug"
import { useState } from "react"

import { categoryCreateSchema } from "@app-types/banned/inventory"

export function CategoryForm({
  initialData,
  categories,
  onSubmit,
  mode = "create",
  formId,
  hideSubmitButton = false,
}: CategoryFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<{
    name: string
    slug: string
    parent_id: string
    image: string
    sort_order: string | number
  }>({
    name: initialData?.name ?? "",
    slug: initialData?.slug ?? "",
    parent_id: initialData?.parent_id ?? "",
    image: initialData?.image ?? "",
    sort_order: initialData?.sort_order ?? 0,
  })

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target
    setFormData(prev => {
      const updated = { ...prev, [name]: value }
      // Auto-generate slug when name changes (only for new categories)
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
          slug: formData.slug,
          parent_id: formData.parent_id || null,
          image: formData.image || null,
          sort_order: Number(formData.sort_order),
        }

        const validation = categoryCreateSchema.safeParse(payload)
        if (!validation.success) {
          setError(
            validation.error.issues
              .map(issue => `${issue.path.join(".")}: ${issue.message}`)
              .join(", "),
          )
          setLoading(false)
          return
        }

        const data: CategoryDataForm = {
          ...validation.data,
          ...(initialData?.id ? { id: initialData.id } : {}),
          ...(initialData?.is_active !== undefined
            ? { is_active: initialData.is_active }
            : {}),
          ...(initialData?.description !== undefined
            ? { description: initialData.description }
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

  // Filter out self from parent options when editing
  const parentOptions = categories.filter(c => c.id !== initialData?.id)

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

      {/* Parent Category */}
      <div>
        <label
          htmlFor='parent_id'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Parent Category
        </label>
        <Dropdown
          name='parent_id'
          value={formData.parent_id}
          onChange={value => {
            setFormData(prev => ({ ...prev, parent_id: value }))
          }}
          options={parentOptions.map(c => ({ label: c.name, value: c.id }))}
          placeholder='None (top level)'
        />
      </div>

      {/* Image */}
      <div>
        <label
          htmlFor='image'
          className='mb-1 block text-sm font-medium text-ink'
        >
          Image URL
        </label>
        <Input
          id='image'
          name='image'
          type='text'
          value={formData.image}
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
              ? "Update Category"
              : "Create Category"}
        </Button>
      )}
    </form>
  )
}
