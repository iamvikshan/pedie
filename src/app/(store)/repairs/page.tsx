import { IconTool } from "@tabler/icons-react"

export const metadata = {
  title: "Repairs — Pedie",
  description:
    "Professional device repair services for smartphones, laptops, tablets, and more. Coming soon to Pedie.",
}

export default function RepairsPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconTool className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Repairs</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Professional device repair services for smartphones, laptops, tablets,
        and more. Our certified technicians will get your devices working like
        new.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
