import { IconCookie } from "@tabler/icons-react"

export const metadata = {
  title: "Cookie Policy — Pedie",
  description:
    "How Pedie uses cookies and similar technologies on our website.",
}

export default function CookiesPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconCookie className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Cookie Policy</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        How Pedie uses cookies and similar technologies on our website.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
