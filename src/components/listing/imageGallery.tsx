'use client'

import Image from 'next/image'
import { useState } from 'react'
import { TbPhoto } from 'react-icons/tb'
import { motion, AnimatePresence } from 'motion/react'

interface ImageGalleryProps {
  images: string[]
  productName: string
}

export function ImageGallery({ images, productName }: ImageGalleryProps) {
  const galleryImages = images ?? []

  // Track the actual image URL instead of a numerical index
  const [activeImage, setActiveImage] = useState<string | null>(null)

  if (galleryImages.length === 0) {
    return (
      <div className='flex aspect-square items-center justify-center rounded-[40px] border border-border/50 bg-surface-variant/30 shadow-sm'>
        <div className='text-center text-ink-muted'>
          <TbPhoto
            className='mx-auto mb-2 h-16 w-16 opacity-30'
            aria-hidden='true'
          />
        </div>
      </div>
    )
  }

  // DERIVED STATE:
  // If the user's clicked image exists in the current variant's gallery, show it.
  // If the variant changed (e.g., switched from Black to Blue), the old image
  // won't be in the new array, so it automatically snaps back to the 1st image.
  const currentImage =
    activeImage && galleryImages.includes(activeImage)
      ? activeImage
      : galleryImages[0]

  const safeIndex = galleryImages.indexOf(currentImage)
  const isSvg = currentImage?.toLowerCase().endsWith('.svg')

  return (
    <div className='flex flex-col gap-4'>
      {/* Main Stage (Pedie 2.0 Squircle) */}
      <div className='relative aspect-square overflow-hidden rounded-[40px] border border-border/50 bg-surface-variant/30 shadow-sm'>
        <AnimatePresence mode='wait'>
          <motion.div
            key={currentImage}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className='absolute inset-0'
          >
            <Image
              src={currentImage}
              alt={`View angle 1 of refurbished ${productName}`}
              fill
              unoptimized={isSvg}
              className='object-contain p-10'
              sizes='(max-width: 768px) 100vw, 50vw'
              priority
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Interactive Thumbnails */}
      {galleryImages.length > 1 && (
        <div className='flex gap-3 overflow-x-auto py-2 hide-scrollbar'>
          {galleryImages.map((image, index) => {
            const isSelected = index === safeIndex
            return (
              <button
                key={index}
                // We update the state with the raw image string now
                onClick={() => setActiveImage(image)}
                className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border transition-all duration-200 active:scale-95 ${
                  isSelected
                    ? 'border-primary bg-surface ring-2 ring-primary ring-offset-2 ring-offset-background'
                    : 'border-border/50 bg-surface-variant/30 hover:border-primary/50 hover:bg-surface-variant/50'
                }`}
                aria-label={`View image ${index + 1}`}
                aria-pressed={isSelected}
              >
                <Image
                  src={image}
                  alt={`View angle ${index + 1} of refurbished ${productName}`}
                  fill
                  unoptimized={image.toLowerCase().endsWith('.svg')}
                  className='object-contain p-3'
                  sizes='80px'
                />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
