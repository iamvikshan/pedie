import { TbStarFilled, TbDiscountFilled } from 'react-icons/tb'
// import { getFeaturedReviews } from '@lib/data/reviews' // Wire this up later!

const REVIEWS = [
  {
    id: '1',
    author: 'David K.',
    product: 'iPhone 14 Pro Max',
    condition: 'Excellent',
    content:
      "Honestly couldn't tell this wasn't brand new. The 50-point inspection is no joke. Battery health was at 98% and delivery to Nairobi took exactly one day.",
  },
  {
    id: '2',
    author: 'Sarah M.',
    product: 'MacBook Air M2',
    condition: 'Premium',
    content:
      "I was skeptical about buying refurbished laptops online, but Pedie's 3-month warranty gave me peace of mind. Not a single scratch. Saved over 40k KES.",
  },
  {
    id: '3',
    author: 'Brian O.',
    product: 'Samsung Galaxy S23 Ultra',
    condition: 'Good',
    content:
      "Got the 'Good' condition to save some cash. A few tiny scuffs on the bezel, but I put a case on it immediately anyway. The screen is flawless and it runs perfectly.",
  },
]

export async function SocialProof() {
  // const reviews = await getFeaturedReviews(3)
  const reviews = REVIEWS // Using dummy data for now

  if (!reviews || reviews.length === 0) return null

  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='mb-10 flex flex-col items-center text-center'>
        <h2 className='mb-3 text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
          {/* Fixed unescaped quote */}
          Don&apos;t just take{' '}
          <span className='text-primary'>our word for it.</span>
        </h2>
        <p className='max-w-xl text-lg text-ink-muted'>
          Join thousands of smart Kenyans who switched to premium refurbished
          tech.
        </p>
      </div>

      <div className='flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0'>
        {/* Removed the unused 'index' parameter */}
        {reviews.map(review => (
          <div
            key={review.id}
            className='group flex w-[320px] shrink-0 snap-start flex-col justify-between rounded-3xl border border-border/50 bg-surface p-8 shadow-sm transition-all hover:-translate-y-1 hover:border-border hover:shadow-md md:w-auto'
          >
            <div>
              <div className='mb-6 flex items-center gap-1 text-primary'>
                {[1, 2, 3, 4, 5].map(star => (
                  <TbStarFilled key={star} className='h-5 w-5' />
                ))}
              </div>

              <p className='text-base leading-relaxed text-ink/90'>
                {/* Fixed unescaped quotes */}
                &quot;{review.content}&quot;
              </p>
            </div>

            <div className='mt-8 flex items-center gap-4 border-t border-border/50 pt-6'>
              <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-lg font-bold text-surface shadow-inner'>
                {review.author.charAt(0)}
              </div>
              <div className='flex flex-col'>
                <div className='flex items-center gap-1'>
                  <span className='font-bold text-ink'>{review.author}</span>
                  <TbDiscountFilled
                    className='h-4 w-4 text-primary'
                    title='Verified Buyer'
                  />
                </div>
                <span className='text-xs font-medium text-ink-muted'>
                  Bought: {review.product}{' '}
                  <span className='opacity-60'>({review.condition})</span>
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
