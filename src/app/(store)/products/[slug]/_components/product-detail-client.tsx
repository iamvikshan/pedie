"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { IconBattery4, IconShieldCheck } from "@tabler/icons-react"
import type { z } from "@schemas/supazod"

import type { getStorefrontPDP } from "@data/offers"
import { activeOfferSchema, siblingVariantSchema } from "@schemas/offers"

import { ErrorBoundary } from "@components/particles/error-boundary"
import { ImageGallery } from "@/app/(store)/products/[slug]/_components/image-gallery"
import { OfferMetadata } from "@/app/(store)/products/[slug]/_components/offer-metadata"
import VariantSelector from "@/app/(store)/products/[slug]/_components/variant-selector"
import { CheckoutModule } from "./checkout-module"

function getWarrantyMonths(condition?: string): number {
  switch (condition) {
    case "brand_new":
      return 12
    case "like_new":
      return 6
    case "excellent":
      return 6
    case "very_good":
      return 3
    case "good":
      return 3
    case "for_parts":
      return 0
    default:
      return 3
  }
}

type ProductDetailClientProps = {
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
  siblings: z.infer<typeof siblingVariantSchema>[]
  offers: z.infer<typeof activeOfferSchema>[]
  siteUrl: string
}

function useUrlSync(
  productSlug: string | null | undefined,
  sku: string | undefined,
) {
  useEffect(() => {
    if (!productSlug || !sku) return
    const cleanedSlug = productSlug.trim()
    const cleanedSku = sku.trim()
    if (!cleanedSlug || !cleanedSku) return

    try {
      window.history.replaceState(
        null,
        "",
        `/products/${encodeURIComponent(cleanedSlug)}?sku=${encodeURIComponent(cleanedSku)}`,
      )
    } catch (error) {
      console.error("Failed to update URL:", error)
    }
  }, [productSlug, sku])
}

function useStickyObserver(buyBoxRef: React.RefObject<HTMLDivElement | null>) {
  const [showStickyBar, setShowStickyBar] = useState(false)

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

    const currentBuyBox = buyBoxRef.current
    if (currentBuyBox) observer.observe(currentBuyBox)
    return () => {
      observer.disconnect()
    }
  }, [buyBoxRef])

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

  return showStickyBar
}

export default function ProductDetailClient({
  product,
  siblings,
  offers,
  siteUrl,
}: ProductDetailClientProps) {
  // Resolve the initial offer from the ?sku= URL param so deep links and
  // variant-selector navigations land on the correct offer (and its CTA).
  const searchParams = useSearchParams()
  const initialOffer = useMemo(() => {
    const skuParam = searchParams.get("sku")
    if (skuParam) {
      const match = offers.find(o => o.sku === skuParam)
      if (match) return match
    }
    return offers[0]
  }, [offers, searchParams])

  const [selectedOffer, setSelectedOffer] = useState<
    z.infer<typeof activeOfferSchema> | undefined
  >(initialOffer)
  const [isMounted, setIsMounted] = useState(false)

  const buyBoxRef = useRef<HTMLDivElement>(null)

  // Custom Hooks for Syncing and Intersection Observing
  useUrlSync(product.product_slug, selectedOffer?.sku)
  const showStickyBar = useStickyObserver(buyBoxRef)

  // Hydration safety for React Portals
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMounted(true)
    }, 0)
    return () => {
      clearTimeout(timer)
    }
  }, [])

  const warrantyMonths = getWarrantyMonths(selectedOffer?.condition)
  // Selected offer images use the DB waterfall (offer -> variant -> product ->
  // generic). Without a selected offer, render an empty gallery.
  const displayImages = useMemo(
    () => selectedOffer?.images ?? [],
    [selectedOffer],
  )

  const renderMobileHeader = () => (
    <div className='md:hidden flex flex-col gap-1 mb-4'>
      <h1 className='font-heading text-3xl font-extrabold tracking-tight text-foreground'>
        {product.brand_name} {product.product_name}
      </h1>
      <span className='text-sm font-semibold text-muted-foreground capitalize'>
        {selectedOffer?.storage} • {selectedOffer?.color} •{" "}
        {selectedOffer?.condition.replace(/_/g, " ")}
      </span>
    </div>
  )

  const renderMicroTrustBadges = () => (
    <div className='mt-4 md:mt-6 flex flex-wrap gap-4 items-center justify-center md:justify-start md:ml-[92px] opacity-70'>
      <div className='flex items-center gap-1.5'>
        <IconBattery4 className='h-4 w-4 md:h-5 md:w-5 text-foreground' />
        <span className='text-[10px] md:text-xs font-bold text-foreground uppercase tracking-wider'>
          {selectedOffer?.battery_health
            ? `Min ${selectedOffer.battery_health.toString()}% Battery`
            : "Min 80% Battery"}
        </span>
      </div>
      <div className='flex items-center gap-1.5'>
        <IconShieldCheck className='h-4 w-4 md:h-5 md:w-5 text-foreground' />
        <span className='text-[10px] md:text-xs font-bold text-foreground uppercase tracking-wider'>
          Fully Inspected
        </span>
      </div>
    </div>
  )

  return (
    <>
      {/* THE PORTAL: Handles both Mobile Dock AND Desktop Sticky Bar */}
      {isMounted &&
        selectedOffer &&
        createPortal(
          <div
            className={`fixed left-0 w-full z-50 glass border-x-0 border-t-0 shadow-sm transition-transform duration-300
            /* Mobile: Always visible, docked at bottom */
            bottom-0 translate-y-0
            /* Desktop: Docked at top, visibility controlled by showStickyBar */
            md:bottom-auto md:top-0 ${showStickyBar ? "md:translate-y-0" : "md:-translate-y-full"}
          `}
          >
            <CheckoutModule
              layout='sticky'
              product={product}
              activeOffer={selectedOffer}
              warrantyMonths={warrantyMonths}
              siteUrl={siteUrl}
            />
          </div>,
          document.body,
        )}

      {renderMobileHeader()}

      {/* ZONE 1: The Main Grid */}
      <div className='grid md:grid-cols-12 gap-6 md:gap-12 pb-28 md:pb-0'>
        {/* LEFT COLUMN: Image Stage */}
        <div className='md:col-span-7 h-fit md:sticky md:top-24'>
          <ImageGallery
            images={displayImages}
            productName={`${product.brand_name} ${product.product_name}`}
          />

          {renderMicroTrustBadges()}
        </div>

        {/* RIGHT COLUMN: The Buy Box & Configurator
            `min-w-0` is load-bearing, not tidying. A GRID ITEM takes
            `min-width: auto`, which refuses to shrink below its content's
            min-content width — and this column holds a horizontal scroller, so
            its min-content is the whole row of cards laid end to end. Measured
            on a 390px viewport: the column sat at 1608px inside a 350px grid,
            and every card left the page. Same failure as the `fieldset`'s
            `min-inline-size`, one level up: a scroller is only clipped if every
            ancestor is told it may shrink. */}
        <div className='md:col-span-5 flex min-w-0 flex-col gap-6 md:gap-8'>
          {/* THE DESKTOP BUY BOX (Hidden on mobile entirely!) */}
          {selectedOffer && (
            <div className='hidden md:block' ref={buyBoxRef}>
              <CheckoutModule
                layout='card'
                product={product}
                activeOffer={selectedOffer}
                warrantyMonths={warrantyMonths}
                siteUrl={siteUrl}
              />
            </div>
          )}

          {/* THE CONFIGURATOR IS THE MOST MOVEABLE PART OF THIS PAGE — every
              chip and every sibling swaps the offer under it — so it is the
              likeliest to throw, and it was unguarded. Without a boundary React
              unmounts the whole tree and the sticky CTA, being a portal on
              `document.body`, keeps painting over a blank page. `resetKey`
              clears a caught error when the shopper moves to another offer,
              rather than leaving the region dead for the session. */}
          <ErrorBoundary label='pdp:configurator' resetKey={selectedOffer?.sku}>
            <VariantSelector
              siblings={siblings}
              currentSlug={product.product_slug}
              offers={offers}
              selectedOffer={selectedOffer}
              onSelectOffer={setSelectedOffer}
            />
          </ErrorBoundary>

          {selectedOffer && (
            <ErrorBoundary label='pdp:metadata' resetKey={selectedOffer.sku}>
              <OfferMetadata metadata={selectedOffer.metadata ?? null} />
            </ErrorBoundary>
          )}
        </div>
      </div>
    </>
  )
}
