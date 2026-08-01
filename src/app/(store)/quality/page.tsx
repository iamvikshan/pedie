import type { Metadata } from "next"
import Link from "next/link"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { IconTool, IconArrowLeft } from "@tabler/icons-react"

export const metadata: Metadata = {
  title: "Our Quality Charter | Pedie",
  description:
    "Learn about Pedie’s rigorous 50-point inspection and cosmetic grading standards.",
}

export default function QualityPage() {
  return (
    <div className='flex min-h-[70vh] w-full flex-col items-center justify-center px-6 text-center'>
      <div className='mb-8 flex size-20 items-center justify-center rounded-full bg-muted text-muted-foreground shadow-inner'>
        <IconTool className='size-10 animate-pulse' />
      </div>

      <h1 className='mb-4 text-4xl font-extrabold tracking-tight text-foreground md:text-5xl'>
        Building the <span className='text-primary'>Visualizer.</span>
      </h1>

      <p className='mx-auto mb-10 max-w-lg text-lg text-muted-foreground'>
        We are crafting an interactive 3D experience so you can see exactly what
        &quot;Premium&quot;, &quot;Excellent&quot;, and &quot;Good&quot; mean
        before you buy. Check back soon.
      </p>

      <Link
        href='/'
        className={cn(
          buttonVariants({ variant: "secondary" }),
          "gap-2 inline-flex",
        )}
      >
        <IconArrowLeft className='size-4' />
        Back to Shopping
      </Link>
    </div>
  )
}
