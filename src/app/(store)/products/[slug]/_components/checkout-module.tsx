"use client"

import React, { useMemo } from "react"
import Image from "next/image"
import { z } from "zod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { getDisplayPricing } from "@/lib/format/price"
import { formatPrice } from "@/lib/format"
import { PriceDisplay } from "@/app/(store)/_components/price-display"
import { AddToBag } from "@/app/(store)/products/[slug]/_components/add-to-bag"
import { IncludesList } from "./includes-list"
import type { getStorefrontPDP } from "@data/offers"

export type CheckoutModuleProps = {
  layout: "card" | "sticky"
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
  activeOffer: z.infer<typeof activeOfferAirlockSchema>
  warrantyMonths: number
  siteUrl: string
}

export function CheckoutModule({
  layout,
  product,
  activeOffer,
  warrantyMonths,
  siteUrl,
}: CheckoutModuleProps) {
  const pricingData = useMemo(
    () => ({
      price: activeOffer.price,
      list_price: activeOffer.list_price,
      msrp: activeOffer.msrp,
      primary_badge_type: activeOffer.discount_badge ? "sale" : null,
      primary_badge_pct: null,
      savings_amount: activeOffer.savings_amount ?? null,
      savings_pct: activeOffer.savings_pct ?? null,
    }),
    [
      activeOffer.price,
      activeOffer.list_price,
      activeOffer.msrp,
      activeOffer.discount_badge,
      activeOffer.savings_amount,
      activeOffer.savings_pct,
    ],
  )

  const stickyPricing = getDisplayPricing(pricingData)
  const displayImages = activeOffer.images

  // Preorder state + deposit are driven by the offer (DB), not a prop.
  const offerIsPreorder = activeOffer.offer_type === "preorder"

  // ==========================================
  // STATE A: The In-Page Buy Box (Desktop Only)
  // ==========================================
  if (layout === "card") {
    return (
      <div className='flex flex-col bg-surface p-5 md:p-6 rounded-2xl md:rounded-3xl border border-border shadow-sm gap-5 md:gap-6'>
        <div className='hidden md:flex flex-col gap-2'>
          <h2 className='font-heading text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            {product.product_name}
          </h2>
          <span className='text-sm font-semibold text-ink-muted capitalize tracking-wide'>
            {activeOffer.storage} • {activeOffer.color} •{" "}
            {activeOffer.condition.replace(/_/g, " ")}
          </span>
        </div>

        <div className='pt-2'>
          <PriceDisplay
            variant='detail'
            pricing={pricingData}
            isPreorder={offerIsPreorder}
            deposit={activeOffer.deposit}
          />
        </div>

        <div className='flex flex-col gap-4 pt-2'>
          <AddToBag product={product} offer={activeOffer} siteUrl={siteUrl} />

          {/* THE NEW DYNAMIC INCLUDES LIST */}
          <IncludesList
            includes={activeOffer.includes}
            warrantyMonths={warrantyMonths}
          />
        </div>
      </div>
    )
  }

  // ==========================================
  // STATE B & C: The Sticky Bar / Mobile Dock
  // ==========================================
  return (
    <div className='pedie-container py-3 pb-safe md:py-0 md:h-20 flex items-center justify-between'>
      <div className='hidden md:flex items-center gap-4'>
        {displayImages[0] && (
          <div className='h-12 w-12 relative rounded-lg bg-white overflow-hidden border border-border/50 shrink-0'>
            <Image
              src={displayImages[0]}
              alt={product.product_name}
              fill
              sizes='48px'
              className='object-contain p-1'
            />
          </div>
        )}
        <div className='flex flex-col'>
          <span className='font-bold text-ink truncate max-w-[200px] lg:max-w-[300px]'>
            {product.brand_name} {product.product_name}
          </span>
          <span className='text-xs font-medium text-ink-muted capitalize'>
            {activeOffer.storage} • {activeOffer.color} •{" "}
            {activeOffer.condition.replace(/_/g, " ")}
          </span>
        </div>
      </div>

      <div className='flex items-center justify-between md:justify-end gap-4 w-full md:w-auto'>
        <div className='flex flex-col items-start md:items-end'>
          <div className='flex items-end gap-2'>
            {stickyPricing.strikethroughPrice && (
              <span className='text-sm font-medium text-ink-muted line-through decoration-ink-muted/50 mb-1'>
                {formatPrice(stickyPricing.strikethroughPrice)}
              </span>
            )}
            <span className='text-2xl md:text-[28px] leading-none font-black tracking-tighter text-ink font-mono'>
              {formatPrice(stickyPricing.displayPrice)}
            </span>
          </div>
          {stickyPricing.badgeText && (
            <span
              className={`text-[10px] md:text-xs font-bold uppercase tracking-widest mt-0.5 ${
                stickyPricing.badgeType === "flash_sale" ||
                stickyPricing.badgeType === "deal"
                  ? "text-error"
                  : "text-success"
              }`}
            >
              {stickyPricing.badgeText}
            </span>
          )}
        </div>
        <div className='flex items-center gap-3 shrink-0'>
          <AddToBag product={product} offer={activeOffer} siteUrl={siteUrl} />
        </div>
      </div>
    </div>
  )
}
