import { IconLeaf } from "@tabler/icons-react"

export const metadata = {
  title: "Sustainability — Pedie",
  description:
    "How buying refurbished reduces e-waste and why Pedie is committed to a circular economy.",
}

export default function SustainabilityPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconLeaf className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>
        Sustainability
      </h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        How buying refurbished reduces e-waste and why Pedie is committed to a
        circular economy.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
