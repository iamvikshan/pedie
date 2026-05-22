'use client'

import { CategoryForm } from '@components/admin/categoryForm'
import { DataTable } from '@components/admin/dataTable'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import type { ColumnDef } from '@tanstack/react-table'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { categoryColumns } from './columns'

interface Category {
  id: string
  name: string
  slug: string
  sort_order: number
  parent_id: string | null
  image_url: string | null
}

interface CategoriesClientProps {
  categories: Category[]
}

export function CategoriesClient({ categories }: CategoriesClientProps) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (data: Record<string, unknown>) => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!res.ok) {
        let message = 'Failed to create category'
        try {
          const err = await res.json()
          message = err.error || 'Failed to create category'
        } catch {
          // Response was not JSON
        }
        setError(message)
        return
      }

      setShowForm(false)
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <div className='flex justify-end'>
        <Button
          type='button'
          onClick={() => setShowForm(!showForm)}
          disabled={isLoading}
          variant='primary'
        >
          {showForm ? 'Cancel' : '+ New Category'}
        </Button>
      </div>
      {error && (
        <Alert variant='error' className='my-4'>
          {error}
        </Alert>
      )}
      {showForm && (
        <div className='max-w-xl rounded-lg border border-border bg-surface-variant p-6'>
          <CategoryForm categories={categories} onSubmit={handleSubmit} />
        </div>
      )}
      <DataTable
        columns={
          categoryColumns as ColumnDef<Record<string, unknown>, unknown>[]
        }
        data={categories as unknown as Record<string, unknown>[]}
      />
    </>
  )
}
