import { IconTruck } from "@tabler/icons-react"

export const metadata = {
  title: "Shipping Info — Pedie",
  description:
    "Delivery timelines, coverage areas, and shipping costs for Pedie orders across Kenya.",
}

export default function ShippingPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconTruck className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Shipping Info</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Delivery timelines, coverage areas, and shipping costs for Pedie orders
        across Kenya.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
