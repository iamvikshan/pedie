"use client"

import { z } from "zod"
import { PublicVwStorefrontPdpRow } from "@app-types/supazod"
import { activeOfferAirlockSchema } from "@/lib/schemas/offers"
import { WHATSAPP_NUMBER } from "@/config"
import { TbBrandWhatsapp } from "react-icons/tb"
import { Button } from "@components/ui/button"

export type ReferralCtaProps = {
  product: PublicVwStorefrontPdpRow
  offer: z.infer<typeof activeOfferAirlockSchema>
  siteUrl: string
}

export function ReferralCta({ product, offer, siteUrl }: ReferralCtaProps) {
  const whatsappNumber = WHATSAPP_NUMBER as string
  if (!whatsappNumber) return null

  const name = product.product_name ?? ""
  const storage = product.storage ?? ""
  const color = product.color ?? ""
  const condition = offer.condition.replace(/_/g, " ")
  const sku = offer.sku

  const listingUrl = `${siteUrl}/products/${product.product_slug}?sku=${sku}`

  const greetingMessage = `Hi Pedie! I would like to inquire about the ${name} (${storage} • ${color} • ${condition}).

SKU: ${sku}
Product Link: ${listingUrl}`

  const message = encodeURIComponent(greetingMessage.trim())

  // Strip the + from the number for wa.me URL
  const phoneNumber = WHATSAPP_NUMBER.replace("+", "")
  const url = phoneNumber ? `https://wa.me/${phoneNumber}?text=${message}` : "#"

  return (
    <Button
      href={url}
      target='_blank'
      rel='noopener noreferrer'
      variant='primary'
      size='lg'
      className='w-full !bg-brand-whatsapp hover:!bg-brand-whatsapp-dark text-on-primary shadow-md shadow-brand-whatsapp/20 transition-all duration-200'
      aria-label={`Ask about ${name} on WhatsApp`}
    >
      <TbBrandWhatsapp className='h-6 w-6' aria-hidden='true' />
      <span>Ask on WhatsApp</span>
    </Button>
  )
}
