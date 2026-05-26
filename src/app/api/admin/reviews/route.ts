import { requireAdmin } from '@lib/auth/adminGuard'
import { deleteReview, getAdminReviews } from '@data/admin'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const url = new URL(request.url)
    const ratingParam = url.searchParams.get('rating')
    const rawRating = ratingParam ? Number(ratingParam) : undefined
    const rating =
      rawRating !== undefined &&
      Number.isFinite(rawRating) &&
      Number.isInteger(rawRating) &&
      rawRating >= 1 &&
      rawRating <= 5
        ? rawRating
        : undefined
    const rawPage = Number(url.searchParams.get('page')) || 1
    const page = Math.max(1, Math.floor(rawPage))
    const rawLimit = Number(url.searchParams.get('limit')) || 10
    const limit = Math.min(Math.max(rawLimit, 1), 100)

    const result = await getAdminReviews({ rating, page, limit })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch reviews:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const url = new URL(request.url)
    const id = url.searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { error: 'Review ID is required' },
        { status: 400 }
      )
    }

    await deleteReview(id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete review:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
