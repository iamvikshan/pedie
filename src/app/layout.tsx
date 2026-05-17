import type { Metadata } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@components/auth/authProvider'
import { CartHydration } from '@components/cart/cartHydration'
import { Footer } from '@components/layout/footer'
import { HeaderWrapper } from '@components/layout/headerWrapper'
import { WishlistProvider } from '@components/wishlist/wishlistProvider'
import { organizationJsonLd, safeJsonLd } from '@lib/seo/structuredData'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { ThemeProvider } from 'next-themes'
import { SITE_URL } from '@/config'

// Optional: If you use Sonner for premium toast notifications
// import { Toaster } from 'sonner'

import { CartDrawer } from '@components/cart/cartDrawer'

// 1. The Body Font (Highly readable, neutral)
const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

// 2. The Heading Font (Pedie 2.0 Upgrade: Geometric, heavy, premium)
const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-plus-jakarta',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Pedie | Quality Refurbished Electronics in Kenya',
    template: '%s | Pedie',
  },
  description:
    'Shop quality refurbished smartphones, laptops, and electronics at affordable prices in Kenya. Every device tested, graded, and backed by a 3-month warranty.',
  openGraph: {
    type: 'website',
    siteName: 'Pedie',
    locale: 'en_KE',
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang='en' suppressHydrationWarning>
      <head>
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(organizationJsonLd()),
          }}
        />
      </head>
      <body
        // Applied both font variables here
        className={`${inter.variable} ${plusJakarta.variable} antialiased bg-background text-ink min-h-screen flex flex-col`}
      >
        <ThemeProvider attribute='class' defaultTheme='system' enableSystem>
          <AuthProvider>
            <WishlistProvider>
              <CartHydration />
              <HeaderWrapper />
              <main className='flex-1 overflow-x-hidden'>{children}</main>
              <Footer />
              {/* Pedie 2.0 Global Injections */}
              <CartDrawer />{' '}
              {/* <Toaster position="bottom-right" theme="system" /> */}
            </WishlistProvider>
          </AuthProvider>
        </ThemeProvider>
        <SpeedInsights />
      </body>
    </html>
  )
}
