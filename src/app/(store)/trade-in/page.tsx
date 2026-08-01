import { IconArrowsExchange } from "@tabler/icons-react"

export const metadata = {
  title: "Trade In — Pedie",
  description:
    "Trade in your old devices for credit towards refurbished tech. Coming soon to Pedie.",
}

export default function TradeInPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconArrowsExchange className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Trade In</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Trade in your old devices for credit towards refurbished tech. Get the
        best value for your used electronics and upgrade to something better.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
