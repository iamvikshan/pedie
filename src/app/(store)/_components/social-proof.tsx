import { IconStarFilled, IconShieldCheckFilled } from "@tabler/icons-react"
import { getFeaturedReviews } from "@/lib/data/reviews"

export async function SocialProof() {
  const featuredReviews = await getFeaturedReviews()

  const reviews = featuredReviews.map(r => {
    let author = "Verified Buyer"
    if (r.profiles && (r.profiles.first_name || r.profiles.last_name)) {
      const first = r.profiles.first_name
      const last = r.profiles.last_name
      author = `${first} ${last}`.trim()
    }

    const product = r.products?.name ?? "Premium Device"

    return {
      id: r.id,
      content: r.body ?? "Outstanding quality and service! Highly recommended.",
      author,
      product,
      condition: "Excellent",
    }
  })

  if (reviews.length === 0) {
    return null
  }

  return (
    <section className='w-full pedie-container py-12 md:py-16'>
      <div className='mb-10 flex flex-col items-center text-center'>
        <h2 className='mb-3 text-3xl font-extrabold tracking-tight text-foreground md:text-4xl'>
          Don&apos;t just take{" "}
          <span className='text-primary'>our word for it.</span>
        </h2>
        <p className='max-w-xl text-lg text-muted-foreground'>
          Join thousands of smart Kenyans who switched to premium refurbished
          tech.
        </p>
      </div>

      <div className='flex gap-4 overflow-x-auto pb-6 pt-2 hide-scrollbar snap-x md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0'>
        {reviews.map(review => (
          <div
            key={review.id}
            className='group flex w-[320px] shrink-0 snap-start flex-col justify-between rounded-3xl border border-border/50 bg-card p-8 shadow-sm transition-all hover:-translate-y-1 hover:border-border hover:shadow-md md:w-auto'
          >
            <div>
              <div className='mb-6 flex items-center gap-1 text-primary'>
                {[1, 2, 3, 4, 5].map(star => (
                  <IconStarFilled key={star} className='h-5 w-5' />
                ))}
              </div>

              <p className='text-base leading-relaxed text-foreground/90'>
                &quot;{review.content}&quot;
              </p>
            </div>

            <div className='mt-8 flex items-center gap-4 border-t border-border/50 pt-6'>
              <div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-foreground text-lg font-bold text-background shadow-inner'>
                {review.author.charAt(0)}
              </div>
              <div className='flex flex-col'>
                <div className='flex items-center gap-1'>
                  <span className='font-bold text-foreground'>
                    {review.author}
                  </span>
                  <IconShieldCheckFilled
                    className='h-4 w-4 text-primary'
                    title='Verified Buyer'
                  />
                </div>
                <span className='text-xs font-medium text-muted-foreground'>
                  Bought: {review.product}{" "}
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
