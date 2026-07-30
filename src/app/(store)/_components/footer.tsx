import Link from "next/link"
import {
  TbBrandInstagram,
  TbBrandTiktok,
  TbBrandWhatsapp,
  TbBrandX,
  TbBrandYoutube,
} from "react-icons/tb"
import { URLS } from "@/config"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"
import { BrandPlate, MpesaMark, PaypalMark } from "@components/ui/brand-logos"
import { FooterNewsletter } from "./footer-newsletter"

export const FOOTER_LINKS = [
  {
    title: "About Pedie",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Our Story", href: "/story" },
      { label: "Blog", href: "/blog" },
      { label: "Sustainability", href: "/sustainability" },
      { label: "Careers", href: "/careers" },
    ],
  },
  {
    title: "Shop",
    links: [
      { label: "Smartphones", href: "/shop/smartphones" },
      { label: "Laptops", href: "/shop/laptops" },
      { label: "Tablets", href: "/shop/tablets" },
      { label: "Accessories", href: "/shop/accessories" },
      { label: "Deals", href: "/shop/collection/hot-deals" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "FAQ", href: "/faq" },
      { label: "Shipping Info", href: "/shipping" },
      { label: "Returns & Warranty", href: "/returns" },
      { label: "Track Order", href: "/track" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Cookie Policy", href: "/cookies" },
    ],
  },
] as const

const SOCIAL_LINKS = [
  { icon: TbBrandTiktok, href: URLS.social.tiktok, label: "TikTok" },
  { icon: TbBrandInstagram, href: URLS.social.instagram, label: "Instagram" },
  { icon: TbBrandX, href: URLS.social.x, label: "X (Twitter)" },
  { icon: TbBrandYoutube, href: URLS.social.youtube, label: "YouTube" },
  { icon: TbBrandWhatsapp, href: URLS.social.whatsapp, label: "WhatsApp" },
]

export function Footer() {
  return (
    <footer className='glass-footer bg-card pt-12 pb-8 border-t border-border'>
      <div className='w-full pedie-container flex flex-col gap-10'>
        <FooterNewsletter />

        {/* Navigation Grid - Now beautifully spread across 4 columns */}
        <div className='grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-4'>
          {FOOTER_LINKS.map(group => (
            <div key={group.title} className='lg:col-span-1'>
              <div className='hidden md:block'>
                <h4 className='mb-5 text-sm font-bold text-foreground'>
                  {group.title}
                </h4>
                <ul className='flex flex-col gap-3 text-sm text-muted-foreground'>
                  {group.links.map(link => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className='transition-colors hover:text-foreground'
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Mobile Accordion */}
              <div className='md:hidden'>
                <Accordion>
                  <AccordionItem
                    value={group.title}
                    className='border-b border-border/50'
                  >
                    <AccordionTrigger className='py-4 text-sm font-bold text-foreground'>
                      {group.title}
                    </AccordionTrigger>
                    <AccordionPanel>
                      <ul className='flex flex-col gap-3 pl-2 text-sm text-muted-foreground'>
                        {group.links.map(link => (
                          <li key={link.href}>
                            <Link
                              href={link.href}
                              className='block py-1 transition-colors hover:text-foreground'
                            >
                              {link.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </AccordionPanel>
                  </AccordionItem>
                </Accordion>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Section: Socials, Copyright, & Trust Badges */}
        <div className='flex flex-col items-center justify-between gap-6 border-t border-border/50 pt-8 md:flex-row'>
          <p className='text-sm text-muted-foreground'>
            © {new Date().getFullYear()} Pedie. All rights reserved.
          </p>

          <div className='flex items-center gap-3'>
            <BrandPlate label='M-Pesa'>
              <MpesaMark height={18} />
            </BrandPlate>
            <BrandPlate label='PayPal'>
              <PaypalMark height={18} />
            </BrandPlate>
          </div>

          <div className='flex items-center gap-5 text-muted-foreground'>
            {SOCIAL_LINKS.map(social => (
              <a
                key={social.label}
                href={social.href}
                target='_blank'
                rel='noopener noreferrer'
                className='transition-colors hover:text-foreground active:scale-95'
                aria-label={social.label}
              >
                <social.icon className='h-5 w-5' />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
