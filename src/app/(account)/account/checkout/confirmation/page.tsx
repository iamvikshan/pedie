import { Button } from "@components/ui/button"

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function ConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const orderIdParam = Array.isArray(params.orderId)
    ? params.orderId[0]
    : params.orderId
  const paypalIdParam = Array.isArray(params.paypalId)
    ? params.paypalId[0]
    : params.paypalId
  const receiptParam = Array.isArray(params.receipt)
    ? params.receipt[0]
    : params.receipt

  const orderId =
    orderIdParam && UUID_PATTERN.test(orderIdParam) ? orderIdParam : null
  const paypalId = typeof paypalIdParam === "string" ? paypalIdParam : undefined
  const receipt = typeof receiptParam === "string" ? receiptParam : undefined

  return (
    <div className='mx-auto max-w-2xl px-4 py-16 text-center'>
      <div className='mb-6 flex justify-center'>
        <div className='flex h-16 w-16 items-center justify-center rounded-full bg-primary/20'>
          <svg
            className='h-8 w-8 text-primary'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M5 13l4 4L19 7'
            />
          </svg>
        </div>
      </div>

      <h1 className='text-2xl font-bold text-ink'>Order Confirmed!</h1>
      <p className='mt-2 text-ink-muted'>
        Thank you for your order. We&apos;ll send you updates as it progresses.
      </p>

      {orderId && (
        <p className='mt-4 text-sm text-ink-muted'>
          Order ID: <span className='font-mono text-ink'>{orderId}</span>
        </p>
      )}

      {(paypalId || receipt) && (
        <p className='mt-2 text-sm text-ink-muted'>
          Payment Reference:{" "}
          <span className='font-mono text-ink'>{paypalId || receipt}</span>
        </p>
      )}

      <div className='mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center'>
        {orderId && (
          <Button href={`/orders/${orderId}`} variant='premium'>
            Track Order
          </Button>
        )}
        <Button href='/shop' variant='secondary'>
          Shop
        </Button>
      </div>
    </div>
  )
}
