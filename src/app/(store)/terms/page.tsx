import { IconScale } from "@tabler/icons-react"

export const metadata = {
  title: "Terms of Service — Pedie",
  description:
    "The terms governing your use of Pedie and purchases from our marketplace.",
}

export default function TermsPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconScale className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>
        Terms of Service
      </h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        The terms governing your use of Pedie and purchases from our
        marketplace.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
