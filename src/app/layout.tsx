import type { Metadata } from "next"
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
        <ThemeProvider
          attribute='class'
          defaultTheme='light'
          enableSystem={false}
        >
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
        <SpeedInsights />
      </body>
    </html>
  )
}
