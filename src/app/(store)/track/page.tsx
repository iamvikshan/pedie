import { IconMapPin } from "@tabler/icons-react"

export const metadata = {
  title: "Track Order — Pedie",
  description:
    "Track the status of your Pedie order from purchase to delivery.",
}

export default function TrackPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconMapPin className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Track Order</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Track the status of your Pedie order from purchase to delivery.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
