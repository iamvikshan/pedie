import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { IconMoodSad } from "@tabler/icons-react"

export const metadata = {
  title: "Page Not Found — Pedie",
}

export default function NotFound() {
  return (
    <section className='flex min-h-[70vh] flex-col items-center justify-center px-4 text-center'>
      <div className='mb-8 flex size-24 items-center justify-center rounded-full bg-muted text-muted-foreground/50'>
        <IconMoodSad className='size-12' />
      </div>
      <h1 className='mb-3 text-4xl font-extrabold tracking-tight text-foreground'>
        Page not found
      </h1>
      <p className='mb-8 max-w-md text-muted-foreground'>
        The page you are looking for does not exist or has been moved. Let us
        help you find what you need.
      </p>
      <div className='flex flex-wrap items-center justify-center gap-3'>
        <Link href='/' className={buttonVariants({ variant: "default" })}>
          Go Home
        </Link>
        <Link href='/shop' className={buttonVariants({ variant: "secondary" })}>
          Browse Shop
        </Link>
      </div>
    </section>
  )
}
