import { IconMail } from "@tabler/icons-react"

export const metadata = {
  title: "Contact Us — Pedie",
  description:
    "Have a question? Reach out to the Pedie team — we're here to help.",
}

export default function ContactPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconMail className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Contact Us</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Have a question? Reach out to the Pedie team — we're here to help.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
