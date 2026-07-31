import { IconHeart } from "@tabler/icons-react"

export const metadata = {
  title: "Our Story — Pedie",
  description:
    "How Pedie started and where we're headed — making premium tech accessible to everyone in Kenya.",
}

export default function StoryPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconHeart className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Our Story</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        How Pedie started and where we're headed — making premium tech
        accessible to everyone in Kenya.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
