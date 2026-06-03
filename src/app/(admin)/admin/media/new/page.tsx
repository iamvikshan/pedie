import { MediaClient } from '../client'
import type { Metadata } from 'next'
import { Button } from '@components/ui/button'
import { TbChevronLeft } from 'react-icons/tb'

export const metadata: Metadata = {
  title: 'Upload Media | Admin | Pedie',
  description: 'Upload new media files to Cloudflare R2.',
}

export default function NewMediaPage() {
  return (
    <div className='space-y-6 py-6 max-w-4xl mx-auto px-4 md:px-8'>
      <div className='flex items-center justify-between border-b border-border/40 pb-4'>
        <Button
          href='/admin/media'
          variant='secondary'
          size='sm'
          className='gap-1.5'
        >
          <TbChevronLeft className='h-4 w-4' />
          Back to Gallery
        </Button>
      </div>

      <MediaClient />
    </div>
  )
}
