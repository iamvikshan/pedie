import Link from 'next/link'
import {
  TbBrandGithub,
  TbBrandInstagram,
  TbBrandTiktok,
  TbBrandX,
  TbBrandYoutube,
  TbChevronDown,
} from 'react-icons/tb'
import { URLS } from '@/config'
import { NewsletterSignup } from './newsletterSignup'
import { Logo } from '@components/ui/logo'

export const FOOTER_LINKS = [
  {
    title: 'About Pedie',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Our Story', href: '/story' },
      { label: 'Blog', href: '/blog' },
      { label: 'Sustainability', href: '/sustainability' },
      { label: 'Careers', href: '/careers' },
    ],
  },
  {
    title: 'Shop',
    links: [
      { label: 'Smartphones', href: '/collections/smartphones' },
      { label: 'Laptops', href: '/collections/laptops' },
      { label: 'Tablets', href: '/collections/tablets' },
      { label: 'Accessories', href: '/collections/accessories' },
      { label: 'Deals', href: '/deals' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Contact Us', href: '/contact' },
      { label: 'FAQ', href: '/faq' },
      { label: 'Shipping Info', href: '/shipping' },
      { label: 'Returns & Warranty', href: '/returns' },
      { label: 'Track Order', href: '/track' },
    ],
  },
  {
    title: 'Policies',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Cookie Policy', href: '/cookies' },
    ],
  },
] as const

const SOCIAL_LINKS = [
  { icon: TbBrandTiktok, href: URLS.social.tiktok, label: 'TikTok' },
  { icon: TbBrandInstagram, href: URLS.social.instagram, label: 'Instagram' },
  { icon: TbBrandX, href: URLS.social.x, label: 'X (Twitter)' },
  { icon: TbBrandYoutube, href: URLS.social.youtube, label: 'YouTube' },
  { icon: TbBrandGithub, href: URLS.social.github, label: 'GitHub' },
]

export function Footer() {
  return (
    <footer className='glass-footer overflow-x-hidden bg-surface pt-16 pb-8 border-t border-border'>
      <div className='w-full pedie-container'>
        {/* Top Section: Brand + Navigation Grid */}
        <div className='grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-6'>
          {/* Brand & Newsletter (Spans 2 columns on desktop) */}
          <div className='lg:col-span-2'>
            <Logo
              variant='full'
              textClassName='text-3xl'
              iconClassName='h-10 w-10'
            />
            <p className='mb-5 max-w-sm text-sm leading-relaxed text-ink-muted'>
              Quality refurbished electronics for Kenya. Every device tested,
              graded, and backed by a 3-month warranty.
            </p>
            <NewsletterSignup />
          </div>

          {/* Links Grid: Rendered dynamically based on screen size */}
          {FOOTER_LINKS.map(group => (
            <div key={group.title} className='lg:col-span-1'>
              {/* DESKTOP VIEW: Clean, static grid */}
              <div className='hidden md:block'>
                <h4 className='mb-5 text-xs font-bold uppercase tracking-widest text-ink'>
                  {group.title}
                </h4>
                <ul className='flex flex-col gap-4 text-sm text-ink-muted'>
                  {group.links.map(link => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className='transition-colors hover:text-primary'
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* MOBILE VIEW: CSS-only HTML5 details accordion */}
              <details className='group border-b border-border py-4 md:hidden'>
                <summary className='flex cursor-pointer items-center justify-between text-xs font-bold uppercase tracking-widest text-ink list-none [&::-webkit-details-marker]:hidden'>
                  {group.title}
                  <TbChevronDown className='h-5 w-5 text-ink-muted transition-transform duration-300 group-open:rotate-180' />
                </summary>
                <ul className='mt-5 flex flex-col gap-4 pl-2 text-sm text-ink-muted'>
                  {group.links.map(link => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className='block py-1 transition-colors hover:text-primary active:text-primary'
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          ))}
        </div>

        {/* Bottom Section: Socials, Copyright, & Trust Badges */}
        <div className='mt-16 flex flex-col items-center justify-between gap-6 border-t border-border pt-8 md:flex-row'>
          <p className='text-sm text-ink-muted'>
            © {new Date().getFullYear()} Pedie. All rights reserved.
          </p>

          {/* High-Trust Payment Pills */}
          <div className='flex items-center gap-3'>
            <span className='flex h-8 items-center justify-center rounded-md border border-[#52B44B]/20 bg-[#52B44B]/10 px-3 text-xs font-bold tracking-wide text-[#52B44B]'>
              M-PESA
            </span>
            <span className='flex h-8 items-center justify-center rounded-md border border-[#00457C]/20 bg-[#00457C]/10 px-3 text-xs font-bold tracking-wide text-[#00457C]'>
              PayPal
            </span>
          </div>

          {/* Social Links */}
          <div className='flex items-center gap-5 text-ink-muted'>
            {SOCIAL_LINKS.map(social => (
              <a
                key={social.label}
                href={social.href}
                target='_blank'
                rel='noopener noreferrer'
                className='transition-colors hover:text-primary active:scale-95'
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
