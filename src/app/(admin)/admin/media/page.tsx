import { createAdminClient } from '@/lib/supabase/admin'
import type { Metadata } from 'next'
import { Button } from '@components/ui/button'
import { TbPlus } from 'react-icons/tb'
import { redirect } from 'next/navigation'
import { MediaViewController } from '@/components/admin/media/mediaViewController'
import { ReconciliationDashboard } from '@/components/admin/media/reconciliationDashboard'
import { PimTrigger } from '@components/admin/pim/pimTrigger'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { MediaGridClient } from './mediaGridClient'
import type { CatalogAsset } from './columns'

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
  const search = typeof params.search === 'string' ? params.search : ''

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
    p_search_term: search,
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
    const searchQuery = search ? `&search=${encodeURIComponent(search)}` : ''
    redirect(
      `/admin/media?page=${totalPages}&limit=${perPage}&view=${view}${layoutQuery}${searchQuery}`
    )
  }

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Media'
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Media' }]}
      />

      <div className='flex items-center justify-between border-b border-border/40 pb-4 mb-4'>
        <div className='flex items-center gap-6'>
          <MediaViewController currentView={view} />
          {view === 'catalog' && (
            <p className='text-xs text-ink-muted hidden sm:block'>
              {totalCount} total assets
            </p>
          )}
        </div>
        <div className='flex items-center gap-3'>
          <PimTrigger />
          <Button
            href='/admin/media/new'
            variant='premium'
            size='sm'
            className='gap-2'
          >
            <TbPlus className='h-4 w-4' />
            Upload New
          </Button>
        </div>
      </div>

      {view === 'catalog' ? (
        <MediaGridClient
          data={assets as CatalogAsset[]}
          currentPage={currentPage}
          totalPages={totalPages}
          perPage={perPage}
          searchValue={search}
          layout={layout === 'table' ? 'table' : 'grid'}
        />
      ) : (
        <ReconciliationDashboard />
      )}
    </div>
  )
}
