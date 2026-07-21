import { TbMoodSad } from "react-icons/tb"
import Link from "next/link"

export const metadata = {
  title: "Page Not Found — Pedie",
}

export default function NotFound() {
  return (
    <section className='flex min-h-[70vh] flex-col items-center justify-center px-4 text-center'>
      <div className='mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-surface-variant text-ink-muted/50'>
        <TbMoodSad className='h-12 w-12' />
      </div>
      <h1 className='text-4xl font-extrabold tracking-tight text-ink mb-3'>
        Page not found
      </h1>
      <p className='max-w-md text-ink-muted mb-8'>
        The page you are looking for does not exist or has been moved. Let us
        help you find what you need.
      </p>
      <div className='flex flex-wrap items-center justify-center gap-3'>
        <Link
          href='/'
          className='inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-bold text-surface transition-all hover:bg-ink/90 active:scale-95'
        >
          Go Home
        </Link>
        <Link
          href='/shop'
          className='inline-flex h-11 items-center justify-center rounded-full border-2 border-border bg-surface px-6 text-sm font-bold text-ink transition-all hover:bg-surface-variant active:scale-95'
        >
          Browse Shop
        </Link>
      </div>
    </section>
  )
}
