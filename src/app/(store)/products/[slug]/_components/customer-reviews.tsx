import { useMemo } from "react"
import { IconStarFilled, IconStar } from "@tabler/icons-react"
import type { PublicReviewsRow } from "@schemas/supazod"

export type ReviewStats = {
  averageRating: number
  totalReviews: number
  histogram: {
    1: number
    2: number
    3: number
    4: number
    5: number
  }
}

type CustomerReviewsProps = {
  reviews: PublicReviewsRow[]
  stats: ReviewStats
  totalReviews: number
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className='flex items-center gap-0.5 text-warning'>
      {[1, 2, 3, 4, 5].map(star => {
        const isFilled = star <= Math.round(rating)
        return isFilled ? (
          <IconStarFilled key={star} className='h-5 w-5' aria-hidden='true' />
        ) : (
          <IconStar
            key={star}
            className='h-5 w-5 text-muted-foreground/30'
            aria-hidden='true'
          />
        )
      })}
    </div>
  )
}

function HistogramRow({
  star,
  count,
  maxCount,
}: {
  star: 5 | 4 | 3 | 2 | 1
  count: number
  maxCount: number
}) {
  const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0
  const barStyle = useMemo(() => ({ width: `${percentage}%` }), [percentage])

  return (
    <div className='flex items-center gap-4 w-full'>
      <span className='w-10 text-sm font-bold text-muted-foreground text-right whitespace-nowrap shrink-0'>
        {star} ★
      </span>
      <div className='flex-1 h-3 rounded-full bg-muted/50 overflow-hidden border border-border/10'>
        <div
          className='h-full rounded-full bg-warning transition-all duration-500'
          style={barStyle}
        />
      </div>
      <span className='w-10 text-sm font-semibold text-muted-foreground shrink-0'>
        {count}
      </span>
    </div>
  )
}

function ReviewHistogram({ stats }: { stats: ReviewStats }) {
  const maxCount = Math.max(...Object.values(stats.histogram), 1)

  return (
    <div className='flex flex-col gap-3 w-full'>
      {([5, 4, 3, 2, 1] as const).map(star => (
        <HistogramRow
          key={star}
          star={star}
          count={stats.histogram[star]}
          maxCount={maxCount}
        />
      ))}
    </div>
  )
}

function ReviewCard({ review }: { review: PublicReviewsRow }) {
  const date = review.created_at
    ? new Date(review.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      })
    : ""

  return (
    <div className='border-b border-border/40 py-6 last:border-b-0 flex flex-col gap-3'>
      <div className='flex items-center justify-between gap-4'>
        <StarRating rating={review.rating} />
        <span className='text-sm font-medium text-muted-foreground'>
          {date}
        </span>
      </div>

      <div>
        {review.title && (
          <h4 className='font-bold text-foreground text-base mb-1'>
            {review.title}
          </h4>
        )}
        {review.body && (
          <p className='text-sm text-muted-foreground leading-relaxed max-w-3xl'>
            {review.body}
          </p>
        )}
      </div>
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
      <div className='rounded-3xl border border-border/50 bg-muted/30 p-8 shadow-xs text-center md:p-12'>
        <h2 className='text-2xl font-extrabold tracking-tight text-foreground mb-3'>
          Customer Reviews
        </h2>
        <p className='text-muted-foreground text-sm'>
          No reviews available yet for this item configuration tier.
        </p>
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-8 border-t border-border/40 pt-12'>
      <h2 className='text-2xl font-extrabold tracking-tight text-foreground md:text-3xl'>
        Customer Reviews
      </h2>

      {/* METRICS INTERACTIVE BENTO GRID */}
      <div className='grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8'>
        {/* Score Card Dashboard Panel */}
        <div className='flex flex-col items-center justify-center rounded-3xl border border-border/50 bg-muted/30 p-8 text-center shadow-xs'>
          <span className='text-6xl font-black tracking-tight text-foreground mb-2'>
            {stats.averageRating.toFixed(1)}
          </span>
          <StarRating rating={stats.averageRating} />
          <span className='text-sm font-bold text-muted-foreground mt-3'>
            Based on {totalReviews} global{" "}
            {totalReviews === 1 ? "rating" : "ratings"}
          </span>
        </div>

        {/* Breakdown Histogram Dashboard Panel */}
        <div className='flex items-center rounded-3xl border border-border/50 bg-muted/30 p-8 shadow-xs md:col-span-2'>
          <ReviewHistogram stats={stats} />
        </div>
      </div>

      {/* REVIEWS SEGMENTATION STACK */}
      <div className='flex flex-col bg-muted/10 rounded-3xl border border-border/40 px-6 md:px-10 py-2'>
        {reviews.map(review => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </div>
  )
}
