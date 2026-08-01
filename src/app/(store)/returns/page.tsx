import { IconRotate } from "@tabler/icons-react"

export const metadata = {
  title: "Returns & Warranty — Pedie",
  description:
    "Our return policy and warranty coverage — every Pedie device is backed by a quality guarantee.",
}

export default function ReturnsPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconRotate className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>
        Returns & Warranty
      </h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Our return policy and warranty coverage — every Pedie device is backed
        by a quality guarantee.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
