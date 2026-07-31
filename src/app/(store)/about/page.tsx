import { IconInfoCircle } from "@tabler/icons-react"

export const metadata = {
  title: "About Us — Pedie",
  description:
    "Learn about Pedie — Kenya's trusted marketplace for quality refurbished electronics with warranty.",
}

export default function AboutPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconInfoCircle className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>About Us</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Learn about Pedie — Kenya's trusted marketplace for quality refurbished
        electronics with warranty.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
