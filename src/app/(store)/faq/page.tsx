import { IconQuestionMark } from "@tabler/icons-react"

export const metadata = {
  title: "FAQ — Pedie",
  description:
    "Common questions about ordering, shipping, warranties, and refurbished quality at Pedie.",
}

export default function FaqPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconQuestionMark className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>FAQ</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Common questions about ordering, shipping, warranties, and refurbished
        quality at Pedie.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
