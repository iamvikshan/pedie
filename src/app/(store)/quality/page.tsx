import { Button } from '@components/ui/button'
import { TbTool, TbArrowLeft } from 'react-icons/tb'

export const metadata = {
  title: 'Our Quality Charter | Pedie',
  description:
    'Learn about Pedie’s rigorous 50-point inspection and cosmetic grading standards.',
}

export default function QualityPage() {
  return (
    <div className='flex min-h-[70vh] w-full flex-col items-center justify-center px-6 text-center'>
      <div className='mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-surface-variant text-ink-muted shadow-inner'>
        <TbTool className='h-10 w-10 animate-pulse' />
      </div>

      <h1 className='mb-4 text-4xl font-extrabold tracking-tight text-ink md:text-5xl'>
        Building the <span className='text-primary'>Visualizer.</span>
      </h1>

      <p className='mx-auto mb-10 max-w-lg text-lg text-ink-muted'>
        {/* Replaced raw quotes with &quot; for ESLint compliance */}
        We are crafting an interactive 3D experience so you can see exactly what
        &quot;Premium&quot;, &quot;Excellent&quot;, and &quot;Good&quot; mean
        before you buy. Check back soon.
      </p>

      <Button href='/' variant='secondary' className='gap-2'>
        <TbArrowLeft className='h-4 w-4' />
        Back to Shopping
      </Button>
    </div>
  )
}
