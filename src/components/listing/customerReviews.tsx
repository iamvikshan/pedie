import React from 'react'
import { TbStarFilled, TbStar, TbCircleCheck } from 'react-icons/tb'
import type { Database } from '@app-types/database'
import type { ReviewStats } from '@app-types/ui/components'

type Review = Database['public']['Tables']['reviews']['Row']

interface CustomerReviewsProps {
  reviews: Review[]
  stats: ReviewStats
  totalReviews: number
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className='flex items-center gap-0.5 text-warning'>
      {[1, 2, 3, 4, 5].map(star => {
        const isFilled = star <= Math.round(rating)
        return isFilled ? (
          <TbStarFilled key={star} className='h-5 w-5' aria-hidden='true' />
        ) : (
          <TbStar
            key={star}
            className='h-5 w-5 text-ink-muted/30'
            aria-hidden='true'
          />
        )
      })}
    </div>
  )
}

function ReviewHistogram({ stats }: { stats: ReviewStats }) {
  const maxCount = Math.max(...Object.values(stats.histogram), 1)

  return (
    <div className='space-y-3 w-full'>
      {([5, 4, 3, 2, 1] as const).map(star => {
        const count = stats.histogram[star] ?? 0
        const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0

        return (
          <div key={star} className='flex items-center gap-4 w-full'>
            <span className='w-10 text-sm font-bold text-ink-muted text-right whitespace-nowrap shrink-0'>
              {star} ★
            </span>
            <div className='flex-1 h-3 rounded-full bg-surface-variant/50 overflow-hidden border border-border/10'>
              <div
                className='h-full rounded-full bg-warning transition-all duration-500'
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className='w-10 text-sm font-semibold text-ink-muted shrink-0'>
              {count}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function ReviewCard({ review }: { review: Review }) {
  const date = review.created_at
    ? new Date(review.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : ''

  return (
    <div className='border-b border-border/40 py-6 last:border-b-0 flex flex-col gap-3'>
      <div className='flex items-center justify-between gap-4'>
        <StarRating rating={review.rating} />
        <span className='text-sm font-medium text-ink-muted'>{date}</span>
      </div>

      <div>
        {review.title && (
          <h4 className='font-bold text-ink text-base mb-1'>{review.title}</h4>
        )}
        {review.body && (
          <p className='text-sm text-ink-muted leading-relaxed max-w-3xl'>
            {review.body}
          </p>
        )}
      </div>

      {review.verified_purchase && (
        <span className='inline-flex items-center gap-1.5 text-xs text-primary font-bold bg-primary/5 px-2.5 py-1 rounded-full w-fit border border-primary/10'>
          <TbCircleCheck className='h-4 w-4 shrink-0' />
          Verified Purchase
        </span>
      )}
    </div>
  )
}

export function CustomerReviews({
  reviews,
  stats,
  totalReviews,
}: CustomerReviewsProps) {
  if (totalReviews === 0 || stats.totalReviews === 0) {
    return (
      <div className='rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm text-center md:p-12'>
        <h2 className='text-2xl font-extrabold tracking-tight text-ink mb-3'>
          Customer Reviews
        </h2>
        <p className='text-ink-muted text-sm'>
          No reviews available yet for this item configuration tier.
        </p>
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-8 border-t border-border/40 pt-12'>
      <h2 className='text-2xl font-extrabold tracking-tight text-ink md:text-3xl'>
        Customer Reviews
      </h2>

      {/* METRICS INTERACTIVE BENTO GRID */}
      <div className='grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8'>
        {/* Score Card Dashboard Panel */}
        <div className='flex flex-col items-center justify-center rounded-3xl border border-border/50 bg-surface-variant/30 p-8 text-center shadow-sm'>
          <span className='text-6xl font-black tracking-tight text-ink mb-2'>
            {stats.averageRating.toFixed(1)}
          </span>
          <StarRating rating={stats.averageRating} />
          <span className='text-sm font-bold text-ink-muted mt-3'>
            Based on {totalReviews} global{' '}
            {totalReviews === 1 ? 'rating' : 'ratings'}
          </span>
        </div>

        {/* Breakdown Histogram Dashboard Panel */}
        <div className='flex items-center rounded-3xl border border-border/50 bg-surface-variant/30 p-8 shadow-sm md:col-span-2'>
          <ReviewHistogram stats={stats} />
        </div>
      </div>

      {/* REVIEWS SEGMENTATION STACK */}
      <div className='flex flex-col bg-surface-variant/10 rounded-3xl border border-border/40 px-6 md:px-10 py-2'>
        {reviews.map(review => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </div>
  )
}
