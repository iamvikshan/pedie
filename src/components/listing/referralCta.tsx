'use client'

import type { ListingWithProduct } from '@app-types/product'
import { WHATSAPP_NUMBER } from '@/config'
import { TbBrandWhatsapp } from 'react-icons/tb'

interface ReferralCtaProps {
  listing: ListingWithProduct
}

export function ReferralCta({ listing }: ReferralCtaProps) {
  const { product } = listing
  const brand = product?.brand?.name || ''
  const name = product?.name || ''
  const message = encodeURIComponent(
    `Hi, I'm interested in ${brand} ${name} (${listing.sku})`.trim()
  )
  // Strip the + from the number for wa.me URL
  const phoneNumber = (WHATSAPP_NUMBER || '').replace('+', '')
  const url = phoneNumber ? `https://wa.me/${phoneNumber}?text=${message}` : '#'

  return (
    <a
      href={url}
      target='_blank'
      rel='noopener noreferrer'
      className='inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-8 h-12 text-base font-bold text-white transition-all duration-200 hover:bg-[#20bd5a] active:scale-[0.98] shadow-md shadow-[#25D366]/20'
      aria-label={`Ask about ${brand} ${name} on WhatsApp`}
    >
      <TbBrandWhatsapp className='h-6 w-6' aria-hidden='true' />
      <span>Ask on WhatsApp</span>
    </a>
  )
}
