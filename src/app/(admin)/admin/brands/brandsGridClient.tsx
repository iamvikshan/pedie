'use client'

import { DataTable } from '@components/admin/dataTable'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import type { ColumnDef } from '@tanstack/react-table'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { brandColumns } from './columns'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { TbDownload, TbTrash } from 'react-icons/tb'
import type { BrandRow } from '@data/admin'
import { Input } from '@/components/ui/inputs/input'

interface BrandsGridClientProps {
  data: BrandRow[]
}

export function BrandsGridClient({ data }: BrandsGridClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const [showForm, setShowForm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState('')

  // Form State
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [logo, setLogo] = useState('')
  const [website, setWebsite] = useState('')
  const [sortOrder, setSortOrder] = useState('0')

  const filteredBrands = data.filter(
    b =>
      b.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      (b.slug && b.slug.toLowerCase().includes(searchValue.toLowerCase())) ||
      (b.website && b.website.toLowerCase().includes(searchValue.toLowerCase()))
  )

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(filteredBrands, {
      clearTrigger: searchValue,
    })

  const handleExport = (items: BrandRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      [
        'Brand ID',
        'Name',
        'Slug',
        'Logo URL',
        'Website',
        'Sort Order',
        'Active',
      ],
      item => [
        item.id,
        item.name || '',
        item.slug || '',
        item.logo || '',
        item.website || '',
        item.sort_order || 0,
        item.is_active ? 'Yes' : 'No',
      ],
      `brands_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} brands to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: BrandRow[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected brands?`
      )
    ) {
      return
    }

    try {
      await Promise.all(
        items.map(async item => {
          const res = await fetch(`/api/admin/brands/${item.id}`, {
            method: 'DELETE',
          })
          if (!res.ok) {
            throw new Error(`Failed to delete brand with ID: ${item.id}`)
          }
          return res
        })
      )
      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${items.length} brands.`,
        type: 'success',
      })
      setRowSelection({})
      router.refresh()
    } catch (err) {
      console.error('Failed to delete brands:', err)
      addToast({
        title: 'Bulk Action Failed',
        description: 'An error occurred during deletion.',
        type: 'error',
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/admin/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug: slug || undefined,
          logo: logo || null,
          website: website || null,
          sort_order: parseInt(sortOrder) || 0,
        }),
      })

      if (!res.ok) {
        let message = 'Failed to create brand'
        try {
          const err = await res.json()
          message = err.error || 'Failed to create brand'
        } catch {
          // not json
        }
        setError(message)
        return
      }

      setName('')
      setSlug('')
      setLogo('')
      setWebsite('')
      setSortOrder('0')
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
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={searchValue}
              onChange={setSearchValue}
              placeholder='Search brands...'
            />
          }
          actionsElement={
            <div className='flex items-center gap-2'>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => handleExport(filteredBrands)}
              >
                Export
              </Button>
              <Button
                type='button'
                onClick={() => setShowForm(!showForm)}
                disabled={isLoading}
                variant='premium'
                size='sm'
              >
                {showForm ? 'Cancel' : 'Add'}
              </Button>
            </div>
          }
        />
        <DataTable
          columns={
            brandColumns as ColumnDef<Record<string, unknown>, unknown>[]
          }
          data={filteredBrands as unknown as Record<string, unknown>[]}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
        />
      </AdminTableCard>

      <GridBulkActionDock
        selectedItems={selectedRows}
        onClear={clearSelection}
        actions={[
          { label: 'Export', icon: TbDownload, onClick: handleExport },
          {
            label: 'Delete',
            icon: TbTrash,
            onClick: handleDelete,
            variant: 'danger',
          },
        ]}
      />

      {error && (
        <Alert variant='error' className='my-4'>
          {error}
        </Alert>
      )}

      {showForm && (
        <div className='max-w-xl rounded-lg border border-border bg-surface-variant p-6'>
          <h3 className='text-sm font-semibold mb-4 text-ink'>Add New Brand</h3>
          <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
            <div className='flex flex-col gap-1.5'>
              <label className='text-xs font-bold uppercase text-ink-muted'>
                Name
              </label>
              <Input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder='Apple, Samsung, etc.'
                required
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <label className='text-xs font-bold uppercase text-ink-muted'>
                Slug (Optional)
              </label>
              <Input
                value={slug}
                onChange={e => setSlug(e.target.value)}
                placeholder='apple, samsung'
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <label className='text-xs font-bold uppercase text-ink-muted'>
                Logo URL (Optional)
              </label>
              <Input
                value={logo}
                onChange={e => setLogo(e.target.value)}
                placeholder='https://example.com/logo.png'
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <label className='text-xs font-bold uppercase text-ink-muted'>
                Website URL (Optional)
              </label>
              <Input
                value={website}
                onChange={e => setWebsite(e.target.value)}
                placeholder='https://apple.com'
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <label className='text-xs font-bold uppercase text-ink-muted'>
                Sort Order
              </label>
              <Input
                type='number'
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value)}
                placeholder='0'
              />
            </div>
            <Button
              type='submit'
              variant='premium'
              disabled={isLoading}
              className='mt-2'
            >
              {isLoading ? 'Creating...' : 'Create Brand'}
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
