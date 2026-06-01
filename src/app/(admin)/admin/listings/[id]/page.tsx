import { getProductsForListing } from '@data/admin'
import { createAdminClient } from '@lib/supabase/admin'
import { notFound } from 'next/navigation'
import { EditListingClient } from './client'

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = createAdminClient()
  const [{ data: listing, error }, products] = await Promise.all([
    supabase.from('listings').select('*').eq('id', id).single(),
    getProductsForListing(),
  ])

  if (error) {
    if (error.code === 'PGRST116') {
      notFound()
    }
    throw new Error(`Failed to load listing: ${error.message}`)
  }

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold text-ink'>Edit Listing</h2>
      <div className='max-w-2xl rounded-lg border border-border bg-surface-variant p-6'>
        <EditListingClient listing={listing} products={products} />
      </div>
    </div>
  )
}
