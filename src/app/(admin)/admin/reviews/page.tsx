import { getAdminReviews } from '@data/admin'
import { ReviewsGridClient } from './reviewsGridClient'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(params.limit) || 10))
  )
  const ratingParam =
    typeof params.rating === 'string' ? params.rating : undefined
  const rawRating = ratingParam ? Number(ratingParam) : undefined
  const rating =
    rawRating !== undefined &&
    Number.isFinite(rawRating) &&
    Number.isInteger(rawRating) &&
    rawRating >= 1 &&
    rawRating <= 5
      ? rawRating
      : undefined

  const search = typeof params.search === 'string' ? params.search : undefined

  const result = await getAdminReviews({ rating, page, limit, search })

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Reviews'
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Reviews' }]}
      />
      <ReviewsGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ''}
        ratingValue={ratingParam ?? ''}
      />
    </div>
  )
}
