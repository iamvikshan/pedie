import { createClient } from '@/lib/supabase/server'
import { resolveItemImages } from '@/lib/utils/asset'
import { MediaClient } from './client'
import Image from 'next/image'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Media Manager | Admin | Pedie',
  description: 'Manage Cloudflare R2 media uploads and bulk image ingestion.',
}

export default async function MediaPage() {
  const supabase = await createClient()

  // Parallel fetches to prevent sequential waterfall (strictly required by AGENTS.md)
  const [productsRes, listingsRes] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, slug, image')
      .not('image', 'is', null),
    supabase
      .from('listings')
      .select('id, sku, color_family, images, products(slug)')
      .not('images', 'is', null),
  ])

  const products = productsRes.data || []
  const typedListings = (listingsRes.data || []) as unknown as Array<{
    id: string
    sku: string
    color_family: string | null
    images: string[] | null
    products: { slug: string } | null
  }>

  interface Asset {
    url: string
    type: 'product' | 'listing'
    label: string
    identifier: string
  }

  const assets: Asset[] = []

  for (const p of products) {
    if (!p.image) continue
    const urls = resolveItemImages(null, p)
    for (const url of urls) {
      assets.push({
        url,
        type: 'product',
        label: p.name,
        identifier: p.slug,
      })
    }
  }

  for (const l of typedListings) {
    if (!l.images || l.images.length === 0) continue
    const prod = l.products ? { slug: l.products.slug } : null
    const urls = resolveItemImages(l, prod)
    for (const url of urls) {
      assets.push({
        url,
        type: 'listing',
        label: `${l.sku} (${l.color_family || 'Default'})`,
        identifier: l.sku,
      })
    }
  }

  return (
    <div className='space-y-12 py-6 max-w-6xl mx-auto px-4 md:px-8'>
      {/* Smart uploader interface */}
      <MediaClient />

      {/* Database Gallery Grid */}
      <section className='space-y-6'>
        <div className='flex flex-col gap-1 border-b border-border/40 pb-4'>
          <h3 className='font-heading text-xl font-bold text-ink'>
            Database Gallery
          </h3>
          <p className='text-xs text-ink-muted'>
            All active media assets linked to products and listings on the
            platform ({assets.length} total)
          </p>
        </div>

        {assets.length === 0 ? (
          <div className='flex flex-col items-center justify-center p-12 text-center rounded-3xl border border-dashed border-border bg-surface-variant/20'>
            <p className='text-sm text-ink-muted'>
              No active media assets found in database.
            </p>
          </div>
        ) : (
          <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6'>
            {assets.map((asset, index) => (
              <div
                key={`${asset.type}-${asset.identifier}-${index}`}
                className='group relative flex flex-col justify-between bg-surface border border-border/50 rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/30'
              >
                {/* Image Container with Squircle corner styling */}
                <div className='relative w-full aspect-square rounded-xl bg-surface-variant/30 overflow-hidden flex items-center justify-center p-3 mb-3'>
                  <Image
                    src={asset.url}
                    alt={asset.label}
                    fill
                    sizes='(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw'
                    className='object-contain transition-transform group-hover:scale-105 duration-300'
                    loading='lazy'
                  />

                  {/* Absolute Badge */}
                  <div className='absolute top-2 left-2'>
                    {asset.type === 'product' ? (
                      <span className='rounded-full bg-badge-premium/10 px-2.5 py-0.5 text-[10px] font-bold text-badge-premium uppercase tracking-wider'>
                        Product
                      </span>
                    ) : (
                      <span className='rounded-full bg-badge-new/10 px-2.5 py-0.5 text-[10px] font-bold text-badge-new uppercase tracking-wider'>
                        Listing
                      </span>
                    )}
                  </div>
                </div>

                {/* Info Area */}
                <div className='space-y-1 min-w-0'>
                  <h4
                    className='text-xs font-bold text-ink truncate'
                    title={asset.label}
                  >
                    {asset.label}
                  </h4>
                  <p
                    className='text-[10px] font-mono text-ink-muted truncate'
                    title={asset.identifier}
                  >
                    {asset.identifier}
                  </p>
                  <a
                    href={asset.url}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-block text-[10px] text-primary hover:underline font-medium break-all'
                  >
                    View URL
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
