"use client"

import Image from "next/image"
import { useState, useCallback } from "react"
import { TbPhoto } from "react-icons/tb"
import { motion, AnimatePresence } from "motion/react"

const ANIMATION_INITIAL = { opacity: 0, scale: 0.98 }
const ANIMATION_ANIMATE = { opacity: 1, scale: 1 }
const ANIMATION_EXIT = { opacity: 0, scale: 1.02 }
const ANIMATION_TRANSITION = { duration: 0.2, ease: "easeOut" as const }

type ImageGalleryProps = {
  images: string[]
  productName: string
}

export function ImageGallery({ images, productName }: ImageGalleryProps) {
  const galleryImages = images
  const [activeImage, setActiveImage] = useState<string | null>(null)

  if (galleryImages.length === 0) {
    return (
      <div className='flex aspect-square items-center justify-center rounded-4xl border border-border bg-surface-variant/30 shadow-sm'>
        <div className='text-center text-ink-muted'>
          <TbPhoto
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
      <div className='relative flex-1 aspect-square md:aspect-auto md:h-[600px] overflow-hidden rounded-3xl md:rounded-4xl border border-border/50 bg-white shadow-sm dark:shadow-white/5'>
        <AnimatePresence mode='wait'>
          <motion.div
            key={currentImage}
            initial={ANIMATION_INITIAL}
            animate={ANIMATION_ANIMATE}
            exit={ANIMATION_EXIT}
            transition={ANIMATION_TRANSITION}
            className='absolute inset-0'
          >
            <Image
              src={currentImage}
              alt={productName}
              fill
              unoptimized={isSvg}
              // We keep the padding so the product itself doesn't touch the rounded corners
              className='object-contain p-6 md:p-8 lg:p-12'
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
    <button
      onClick={handleClick}
      className={`relative h-12 w-12 md:h-20 md:w-20 shrink-0 overflow-hidden rounded-2xl transition-all duration-300 active:scale-95 bg-white ${
        isSelected
          ? "opacity-100 border-2 border-primary shadow-sm"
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
        className='object-contain p-2'
        sizes='80px'
      />
    </button>
  )
}
