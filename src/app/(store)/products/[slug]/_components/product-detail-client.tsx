"use client"

import { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { TbShieldCheck, TbBattery4 } from "react-icons/tb"

import type { Listing, ConditionGrade } from "@app-types/inventory"
import type { ProductDetailClientProps } from "@app-types/ui/components"

import { ImageGallery } from "@/app/(store)/products/[slug]/_components/image-gallery"
import VariantSelector from "@/app/(store)/products/[slug]/_components/variant-selector"
import { CheckoutModule } from "./checkout-module"
import { Notes } from "@/app/(store)/products/[slug]/_components/condition-notes" // <-- Re-added
import { getCdnUrl } from "@/lib/utils/asset"

function getWarrantyMonths(condition: ConditionGrade): number {
  switch (condition) {
    case "new":
      return 12
    case "premium":
    case "excellent":
      return 6
    case "good":
    case "acceptable":
      return 3
    case "for_parts":
      return 0
    default:
      return 3
  }
}

export default function ProductDetailClient({
  family,
  product,
  initialListing,
  siteUrl,
}: ProductDetailClientProps) {
  const [selectedListing, setSelectedListing] = useState<Listing>(
    initialListing ?? family.representative,
  )
  const [showStickyBar, setShowStickyBar] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  const buyBoxRef = useRef<HTMLDivElement>(null)

  // Hydration safety for React Portals
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMounted(true)
    }, 0)
    return () => {
      clearTimeout(timer)
    }
  }, [])

  // URL Sync
  useEffect(() => {
    try {
      window.history.replaceState(
        null,
        "",
        `/products/${product.slug}?sku=${selectedListing.sku}`,
      )
    } catch (error) {
      console.error("Failed to update URL:", error)
    }
  }, [product.slug, selectedListing.sku])

  // Scroll Observer (Only governs Desktop visibility)
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) {
          const isPast =
            !entry.isIntersecting && entry.boundingClientRect.top < 0
          setShowStickyBar(isPast)
        }
      },
      { threshold: 0, rootMargin: "-100px 0px 0px 0px" },
    )

    if (buyBoxRef.current) observer.observe(buyBoxRef.current)
    return () => {
      observer.disconnect()
    }
  }, [])

  // Suppress Global Header when Desktop Sticky Bar is active
  useEffect(() => {
    const event = new CustomEvent("pedie-sticky-bar", { detail: showStickyBar })
    window.dispatchEvent(event)

    return () => {
      window.dispatchEvent(
        new CustomEvent("pedie-sticky-bar", { detail: false }),
      )
    }
  }, [showStickyBar])

  const listingWithProduct = {
    ...selectedListing,
    product,
  }

  const warrantyMonths = getWarrantyMonths(selectedListing.condition)
  const rawImages =
    (selectedListing as any).offer_images ??
    (selectedListing as any).images ??
    []
  const fallbackImages =
    rawImages.length > 0 ? rawImages : product.image ? [product.image] : []
  const displayImages = fallbackImages.map(getCdnUrl)

  return (
    <>
      {/* THE PORTAL: Handles both Mobile Dock AND Desktop Sticky Bar */}
      {isMounted &&
        createPortal(
          <div
            className={`fixed left-0 w-full z-50 glass-depth transition-transform duration-300
            /* Mobile: Always visible, docked at bottom */
            bottom-0 translate-y-0
            /* Desktop: Docked at top, visibility controlled by showStickyBar */
            md:bottom-auto md:top-0 ${showStickyBar ? "md:translate-y-0" : "md:-translate-y-full"}
          `}
          >
            <CheckoutModule
              layout='bar'
              listing={listingWithProduct}
              warrantyMonths={warrantyMonths}
              isPreorder={selectedListing.listing_type === "preorder"}
              siteUrl={siteUrl}
            />
          </div>,
          document.body,
        )}

      {/* MOBILE ONLY: Above-the-fold Title block */}
      <div className='md:hidden flex flex-col gap-1 mb-4'>
        <h1 className='text-3xl font-extrabold tracking-tight text-ink'>
          {product.brand.name} {product.name}
        </h1>
        <span className='text-sm font-semibold text-ink-muted capitalize'>
          {selectedListing.storage} • {selectedListing.color} •{" "}
          {selectedListing.condition}
        </span>
      </div>

      {/* ZONE 1: The Main Grid */}
      {/* Added pb-28 to allow mobile users to scroll past the persistent bottom dock */}
      <div className='grid md:grid-cols-12 gap-6 md:gap-12 pb-28 md:pb-0'>
        {/* LEFT COLUMN: Image Stage */}
        <div className='md:col-span-7 h-fit md:sticky md:top-24'>
          <ImageGallery
            images={displayImages}
            productName={`${product.brand.name} ${product.name}`}
          />

          {/* Micro-Trust Badges */}
          <div className='mt-4 md:mt-6 flex flex-wrap gap-4 items-center justify-center md:justify-start md:ml-[92px] opacity-70'>
            <div className='flex items-center gap-1.5'>
              <TbBattery4 className='h-4 w-4 md:h-5 md:w-5 text-ink' />
              <span className='text-[10px] md:text-xs font-bold text-ink uppercase tracking-wider'>
                {/* THE FIX: Dynamic Battery Database Value Re-added */}
                {selectedListing.battery_health
                  ? `Min ${selectedListing.battery_health.toString()}% Battery`
                  : "Min 80% Battery"}
              </span>
            </div>
            <div className='flex items-center gap-1.5'>
              <TbShieldCheck className='h-4 w-4 md:h-5 md:w-5 text-ink' />
              <span className='text-[10px] md:text-xs font-bold text-ink uppercase tracking-wider'>
                Fully Inspected
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: The Buy Box & Configurator */}
        <div className='md:col-span-5 flex flex-col gap-6 md:gap-8'>
          {/* THE DESKTOP BUY BOX (Hidden on mobile entirely!) */}
          <div className='hidden md:block' ref={buyBoxRef}>
            <CheckoutModule
              layout='card'
              listing={listingWithProduct}
              warrantyMonths={warrantyMonths}
              isPreorder={selectedListing.listing_type === "preorder"}
              siteUrl={siteUrl}
            />
          </div>

          <VariantSelector
            listings={family.listings}
            selectedListing={selectedListing}
            onSelect={setSelectedListing}
          />

          {/* THE FIX: Condition Warning box Re-added */}
          <Notes notes={selectedListing.notes} />
        </div>
      </div>
    </>
  )
}
