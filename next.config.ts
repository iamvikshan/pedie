import type { NextConfig } from "next"
import { SUPABASE_HOSTNAME, CDN_HOSTNAME } from "./src/config"

const nextConfig: NextConfig = {
  output: "standalone",

  reactCompiler: true,

  experimental: {
    // turbopackFileSystemCacheForBuild: true,
    serverActions: {
      bodySizeLimit: "50mb",
    },
    cpus: 1,
  },

  // Prevent Next.js from aggressively bundling Sharp's C++ binaries
  serverExternalPackages: ["sharp"],

  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    remotePatterns: [
      {
        protocol: "https",
        hostname: SUPABASE_HOSTNAME,
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: CDN_HOSTNAME,
      },
      {
        protocol: "https",
        hostname: "**.swappa.com",
      },
      {
        protocol: "https",
        hostname: "**.backmarket.com",
      },
      {
        protocol: "https",
        hostname: "**.reebelo.com",
      },
      {
        protocol: "https",
        hostname: "**.jijistatic.com",
      },
      {
        protocol: "https",
        hostname: "**.jiji.co.ke",
      },
    ],
  },
  allowedDevOrigins: ["local-origin.dev", "*.local-origin.dev", "127.0.0.1"],
  headers() {
    const cspHeader = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' blob: data: https://${SUPABASE_HOSTNAME} https://${CDN_HOSTNAME} https://*.swappa.com https://*.backmarket.com https://*.reebelo.com https://*.jijistatic.com https://*.jiji.co.ke`,
      "font-src 'self' data:",
      `connect-src 'self' https://${SUPABASE_HOSTNAME} wss://${SUPABASE_HOSTNAME} https://api.paypal.com https://api-m.sandbox.paypal.com https://challenges.cloudflare.com`,
      "frame-src 'self' https://www.sandbox.paypal.com https://www.paypal.com https://challenges.cloudflare.com",
      "media-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests"
    ].join("; ").trim()

    return [
      {
        source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspHeader,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ]
  }
}

export default nextConfig
