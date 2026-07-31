import Image from "next/image"
import { cn } from "@utils/cn"

type MediaFrameProps = {
  src: string
  alt: string
  /** Tailwind aspect utility for the slot. Square by default. */
  aspect?: string
  /** Radius utility. The frame clips, so the photo's corners follow the frame. */
  radius?: string
  className?: string
  sizes?: string
  priority?: boolean
}

/**
 * A fixed-ratio slot that a photo fills.
 *
 * Catalogue photography arrives at whatever ratio the supplier shot it, with
 * square corners. Every surface that shows one — the PDP stage, its thumbnails,
 * the listing card — previously solved that with `object-contain` on a
 * `bg-white` plate, which letterboxes: the photo floats in the middle and the
 * plate fills the rest. In dark mode that plate is a slab of pure white, and it
 * is the single loudest thing on the page.
 *
 * The fix is to stop having a plate. `object-cover` scales the photo until it
 * covers the slot, so the slot IS the photo — nothing shows through, and there
 * is nothing to be theme-inappropriate. `overflow-hidden` plus the radius makes
 * the photo's square corners take the frame's shape.
 *
 * The trade is a crop: cover fills by overflowing the long edge. That is the
 * right trade for catalogue shots, which are centre-weighted with margin around
 * the subject — and it is what the reference PDP does. A photo that genuinely
 * must not be cropped does not belong in a fixed-ratio slot.
 *
 * `bg-muted` sits underneath purely to cover the moment before the image
 * decodes; once loaded it is not visible.
 */
export function MediaFrame({
  src,
  alt,
  aspect = "aspect-square",
  radius = "rounded-2xl",
  className,
  sizes,
  priority,
}: MediaFrameProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-muted",
        aspect,
        radius,
        className,
      )}
      data-slot='media-frame'
    >
      <Image
        src={src}
        alt={alt}
        fill
        // SVGs are vector marks (brand placeholders), not photography — the
        // optimiser rasterises them and they come back soft.
        unoptimized={src.toLowerCase().endsWith(".svg")}
        sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
        priority={priority ?? false}
        className='object-cover'
      />
    </div>
  )
}
