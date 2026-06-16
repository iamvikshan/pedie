import { notFound } from 'next/navigation'
import { TbArrowLeft } from 'react-icons/tb'
import { Button } from '@components/ui/button'
import { CreateProductLoader } from './loaders/createProductLoader'
import { CreateBrandLoader } from './loaders/createBrandLoader'
import { CreateCategoryLoader } from './loaders/createCategoryLoader'
import { CreateListingLoader } from './loaders/createListingLoader'

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const TYPE_TITLES: Record<string, string> = {
  product: 'Create New Product',
  listing: 'Create New Listing',
  category: 'Create New Category',
  brand: 'Create New Brand',
}

export default async function NewItemPage({ searchParams }: PageProps) {
  const params = await searchParams
  const rawType = params.type
  const type = Array.isArray(rawType) ? (rawType[0] ?? '') : (rawType ?? '')
  const title = TYPE_TITLES[type]

  if (!title) {
    notFound()
  }

  return (
    <div className='flex flex-col gap-6 p-6 max-w-4xl mx-auto w-full'>
      {/* Header with Back Button */}
      <div className='flex items-center gap-4'>
        <Button
          href={`/admin/${type === 'category' ? 'categories' : `${type}s`}`}
          variant='secondary'
          size='icon'
          aria-label='Back to list'
        >
          <TbArrowLeft className='h-5 w-5' />
        </Button>
        <div>
          <h1 className='text-2xl font-bold text-ink'>{title}</h1>
        </div>
      </div>

      {/* Centered Form Container Card - Unified Premium Styling */}
      <div className='bg-surface border border-border/50 rounded-3xl p-8 shadow-2xl overflow-hidden flex flex-col'>
        {type === 'product' && <CreateProductLoader />}
        {type === 'brand' && <CreateBrandLoader />}
        {type === 'category' && <CreateCategoryLoader />}
        {type === 'listing' && <CreateListingLoader />}
      </div>
    </div>
  )
}
