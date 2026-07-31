import type { Metadata, Viewport } from "next"
import { Inter, Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import { AuthProvider } from "@/providers/auth-provider"
import { safeJsonLd } from "@lib/seo/structuredData"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { ThemeProvider } from "@teispace/next-themes"
import { CURRENT_ENV, SITE_DESCRIPTION, SITE_URL } from "@/config"
import { isIndexableEnvironment } from "@/config/environment"
import { getGlobalSeoJsonLd } from "@data/seo"

// 1. The Body Font (Highly readable, neutral)
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
})

// 2. The Heading Font (Pedie 2.0 Upgrade: Geometric, heavy, premium)
const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
})

const isIndexable = isIndexableEnvironment(CURRENT_ENV)

/**
 * The `dangerouslySetInnerHTML` payload, built outside JSX so the object
 * identity is stable across renders.
 */
function jsonLdHtml(jsonLd: Record<string, unknown>): { __html: string } {
  return { __html: safeJsonLd(jsonLd) }
}

/**
 * Mobile browser chrome (the address bar) is painted by the OS, so it only
 * follows a `theme-color` hint. These use `prefers-color-scheme` rather than our
 * class because the browser reads them before any script runs — an explicit
 * in-app choice is honoured by the page itself, while this keeps the surrounding
 * chrome from flashing white behind a dark first paint.
 *
 * Values track --color-background in globals.css.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Pedie | Quality Refurbished Electronics in Kenya",
    template: "%s | Pedie",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Pedie",
    locale: "en_KE",
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: isIndexable,
    follow: isIndexable,
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const seoJsonLd = await getGlobalSeoJsonLd()

  return (
    <html lang='en' suppressHydrationWarning>
      <head>
        {seoJsonLd && (
          // Hoisted so the prop object is not rebuilt on every render.
          <script
            type='application/ld+json'
            dangerouslySetInnerHTML={jsonLdHtml(seoJsonLd)}
          />
        )}
      </head>
      <body
        className={`${inter.variable} ${plusJakarta.variable} antialiased bg-background text-foreground min-h-screen flex flex-col overflow-x-hidden`}
      >
        {/* THEME SWAP, and why each prop is here.

            `disableTransitionOnChange` is the fix for the staggered swap. 89
            elements in this app animate colour (`transition-colors` x56,
            `transition-all` x31) across six different durations — 100ms through
            500ms — so flipping the theme used to repaint the page one component
            at a time, like a street losing power building by building. The prop
            injects `* { transition: none !important }` for the swap frame and
            removes it after, so every surface changes on the same tick.

            `defaultTheme='system'` + `enableSystem` addresses the flash it was
            worth working around: with the old `defaultTheme='light'` and system
            detection OFF, a visitor who prefers dark was SERVED light — not
            briefly, permanently. next-themes resolves the preference in a
            blocking inline script before first paint, so honouring the system
            is what removes the flash, rather than smoothing it over after. */}
        <ThemeProvider
          attribute='class'
          defaultTheme='system'
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
        <SpeedInsights />
      </body>
    </html>
  )
}
