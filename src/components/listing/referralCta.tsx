'use client'

import type { ReferralCtaProps } from '@app-types/ui/components'
import { WHATSAPP_NUMBER, SITE_URL } from '@/config'
import { TbBrandWhatsapp } from 'react-icons/tb'
import { Button } from '@components/ui/button'

export function ReferralCta({ listing }: ReferralCtaProps) {
  const { product } = listing
  const name = product?.name || ''
  const storage = listing.storage || ''
  const color = listing.color || ''
  const condition = listing.condition ? listing.condition.replace('_', ' ') : ''
  const sku = listing.sku || ''

  const origin =
    typeof window !== 'undefined' ? window.location.origin : SITE_URL
  const listingUrl = `${origin}/products/${product.slug}?sku=${sku}`

  const greetingMessage = `Hi Pedie! I would like to inquire about the ${name} (${storage} • ${color} • ${condition}).

SKU: ${sku}
Product Link: ${listingUrl}`

  const message = encodeURIComponent(greetingMessage.trim())

  // Strip the + from the number for wa.me URL
  const phoneNumber = (WHATSAPP_NUMBER || '').replace('+', '')
  const url = phoneNumber ? `https://wa.me/${phoneNumber}?text=${message}` : '#'

  return (
    <Button
      href={url}
      target='_blank'
      rel='noopener noreferrer'
      variant='primary'
      size='lg'
      className='w-full !bg-brand-whatsapp hover:!bg-brand-whatsapp-dark text-white shadow-md shadow-brand-whatsapp/20 transition-all duration-200'
      aria-label={`Ask about ${name} on WhatsApp`}
    >
      <TbBrandWhatsapp className='h-6 w-6' aria-hidden='true' />
      <span>Ask on WhatsApp</span>
    </Button>
  )
}
