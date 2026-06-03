import { createAdminClient } from '@/lib/supabase/admin'
import { AdminPagination } from '@/components/admin/adminPagination'
import type { Metadata } from 'next'
import { Button } from '@components/ui/button'
import { TbPlus, TbPhoto, TbLayoutGrid, TbList } from 'react-icons/tb'
import { redirect } from 'next/navigation'
import { MediaViewController } from '@/components/admin/media/mediaViewController'
import { AssetCard } from '@/components/admin/media/assetCard'
import { EmptyState } from '@/components/ui/emptyState'
import { DataTableShell } from '@/components/admin/dataTableShell'
import { mediaColumns } from './columns'
import { ReconciliationDashboard } from '@/components/admin/media/reconciliationDashboard'
import Link from 'next/link'
import { PimTrigger } from '@components/admin/pim/pimTrigger'

export const metadata: Metadata = {
  title: 'Media Gallery | Admin | Pedie',
  description:
    'Manage Cloudflare R2 media gallery assets and upload new media.',
}

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function MediaPage({ searchParams }: PageProps) {
  const params = await searchParams
  const pageInt = Math.floor(Number(params.page) || 1)
  const limitInt = Math.floor(Number(params.limit) || 20)

  let rawView = typeof params.view === 'string' ? params.view : 'catalog'
  let layout = typeof params.layout === 'string' ? params.layout : 'grid'

  // Normalize legacy parameters
  if (rawView === 'gallery') {
    rawView = 'catalog'
    layout = 'grid'
  } else if (rawView === 'table') {
    rawView = 'catalog'
    layout = 'table'
  }

  const view = ['catalog', 'maintenance'].includes(rawView)
    ? rawView
    : 'catalog'

  const currentPage = Math.max(1, pageInt)
  const perPage = Math.max(1, Math.min(100, limitInt))

  const supabase = createAdminClient()

  // Fetch paginated assets directly from database via the search RPC
  const { data, error } = await supabase.rpc('get_deduplicated_media_assets', {
    p_search_term: '',
    p_limit: perPage,
    p_offset: (currentPage - 1) * perPage,
  })

  if (error) {
    throw new Error(`Database error fetching gallery: ${error.message}`)
  }

  const assets = data || []
  const totalCount = assets.length > 0 ? Number(assets[0].total_count) : 0
  const totalPages = Math.ceil(totalCount / perPage) || 1

  // Handle pagination clamping using redirect to preserve searchParams
  if (currentPage > totalPages) {
    const layoutQuery = view !== 'maintenance' ? `&layout=${layout}` : ''
    redirect(
      `/admin/media?page=${totalPages}&limit=${perPage}&view=${view}${layoutQuery}`
    )
  }

  return (
    <div className='space-y-12 py-6 max-w-6xl mx-auto px-4 md:px-8'>
      {/* Header Layout */}
      <div className='flex items-center justify-between border-b border-border/40 pb-4'>
        <div className='flex items-center gap-6'>
          <div className='flex flex-col gap-1'>
            <h2 className='font-heading text-2xl font-semibold text-ink'>
              Media Gallery
            </h2>
            <p className='text-xs text-ink-muted'>
              Manage platform media assets ({totalCount} total assets)
            </p>
          </div>
          <MediaViewController currentView={view} />
        </div>
        <div className='flex items-center gap-3'>
          <PimTrigger />
          <Button href='/admin/media/new' variant='premium' className='gap-2'>
            <TbPlus className='h-4 w-4' />
            Upload New
          </Button>
        </div>
      </div>

      {/* Catalog View */}
      {view === 'catalog' && (
        <section className='space-y-6'>
          {/* Layout Toggle Button Group */}
          <div className='flex justify-end gap-2'>
            <Link
              href={`/admin/media?view=catalog&layout=grid&page=${currentPage}&limit=${perPage}`}
              className={`p-2 rounded-xl border transition-all ${
                layout === 'grid'
                  ? 'bg-primary/10 border-primary/20 text-primary'
                  : 'border-border/50 bg-surface hover:bg-surface-variant/30 text-ink-muted'
              }`}
              title='Grid View'
            >
              <TbLayoutGrid className='h-4 w-4' />
            </Link>
            <Link
              href={`/admin/media?view=catalog&layout=table&page=${currentPage}&limit=${perPage}`}
              className={`p-2 rounded-xl border transition-all ${
                layout === 'table'
                  ? 'bg-primary/10 border-primary/20 text-primary'
                  : 'border-border/50 bg-surface hover:bg-surface-variant/30 text-ink-muted'
              }`}
              title='Table View'
            >
              <TbList className='h-4 w-4' />
            </Link>
          </div>

          {assets.length === 0 ? (
            <EmptyState icon={TbPhoto} title='No Media Found' />
          ) : layout === 'grid' ? (
            <>
              <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6'>
                {assets.map((asset, index) => (
                  <AssetCard
                    key={`${asset.image_path}-${index}`}
                    asset={asset}
                  />
                ))}
              </div>

              {/* Pagination Controls */}
              <div className='border-t border-border/40 pt-4 mt-6'>
                <AdminPagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  perPage={perPage}
                />
              </div>
            </>
          ) : (
            <div className='glass rounded-3xl p-2'>
              <DataTableShell
                columns={mediaColumns}
                data={assets}
                currentPage={currentPage}
                totalPages={totalPages}
                perPage={perPage}
              />
            </div>
          )}
        </section>
      )}

      {/* Maintenance View */}
      {view === 'maintenance' && <ReconciliationDashboard />}
    </div>
  )
}
