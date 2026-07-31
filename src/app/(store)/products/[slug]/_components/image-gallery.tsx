"use client"

import Image from "next/image"
import { useState, useCallback } from "react"
import { IconPhoto } from "@tabler/icons-react"
import { motion, AnimatePresence } from "motion/react"
import { Button } from "@/components/ui/button"
import { easeTransition, galleryStageVariants } from "@lib/motion"

type ImageGalleryProps = {
  images: string[]
  productName: string
}

export function ImageGallery({ images, productName }: ImageGalleryProps) {
  const galleryImages = images
  const [activeImage, setActiveImage] = useState<string | null>(null)

  if (galleryImages.length === 0) {
    return (
      <div className='flex aspect-square items-center justify-center rounded-4xl border border-border bg-muted/30 shadow-xs'>
        <div className='text-center text-muted-foreground'>
          <IconPhoto
            className='mx-auto mb-2 h-16 w-16 opacity-30'
            aria-hidden='true'
          />
        </div>
      </div>
    )
  }

  const currentImage =
    (activeImage && galleryImages.includes(activeImage)
      ? activeImage
      : galleryImages[0]) ?? ""
  const safeIndex = galleryImages.indexOf(currentImage)
  const isSvg = currentImage.toLowerCase().endsWith(".svg")

  return (
    <div className='flex flex-col-reverse md:flex-row gap-3 md:gap-4 h-full'>
      {/* Thumbnails */}
      {galleryImages.length > 1 && (
        <div className='flex md:flex-col justify-center md:justify-start gap-2 md:gap-3 overflow-x-auto md:overflow-y-auto hide-scrollbar md:w-20 shrink-0 py-1 md:py-0'>
          {galleryImages.map((image, index) => {
            const isSelected = index === safeIndex
            return (
              <ThumbnailButton
                key={index}
                image={image}
                index={index}
                isSelected={isSelected}
                productName={productName}
                onClick={setActiveImage}
              />
            )
          })}
        </div>
      )}

      {/* Main Stage */}
      <div className='relative flex-1 aspect-square overflow-hidden rounded-3xl border border-border/50 bg-muted shadow-xs md:h-[600px] md:rounded-4xl'>
        <AnimatePresence mode='wait'>
          <motion.div
            key={currentImage}
            variants={galleryStageVariants}
            initial='hidden'
            animate='visible'
            exit='exit'
            transition={easeTransition}
            className='absolute inset-0'
          >
            <Image
              src={currentImage}
              alt={productName}
              fill
              unoptimized={isSvg}
              // `object-cover`, not `contain`: contain letterboxes a non-1:1 photo
              // and shows the surface behind it, which is why this slot needed a
              // `bg-white` plate — a slab of pure white on a dark PDP. Covering
              // means the slot IS the photo.
              className='object-cover'
              sizes='(max-width: 768px) 100vw, 50vw'
              priority
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

type ThumbnailButtonProps = {
  image: string
  index: number
  isSelected: boolean
  productName: string
  onClick: (image: string | null) => void
}

function ThumbnailButton({
  image,
  index,
  isSelected,
  productName,
  onClick,
}: ThumbnailButtonProps) {
  const handleClick = useCallback(() => {
    onClick(image)
  }, [onClick, image])

  return (
    <Button
      type='button'
      variant='ghost'
      onClick={handleClick}
      className={`relative h-12 w-12 md:h-20 md:w-20 shrink-0 overflow-hidden rounded-2xl p-0 border-0 bg-muted ${
        isSelected
          ? "opacity-100 border-2 border-primary shadow-xs"
          : "opacity-60 border border-border/50 hover:opacity-100 hover:shadow-md"
      }`}
      aria-label={`View image ${index + 1}`}
      aria-pressed={isSelected}
    >
      <Image
        src={image}
        alt={`Angle ${index + 1} of ${productName}`}
        fill
        unoptimized={image.toLowerCase().endsWith(".svg")}
        className='object-cover'
        sizes='80px'
      />
    </Button>
  )
}
