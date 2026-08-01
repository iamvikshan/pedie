import type { NextConfig } from "next"
import { SUPABASE_HOSTNAME, CDN_HOSTNAME } from "./src/config"
import { buildContentSecurityPolicy } from "./src/config/csp"

const nextConfig: NextConfig = {
  output: "standalone",

  reactCompiler: true,

  experimental: {
    turbopackFileSystemCacheForBuild: true,
    useTypeScriptCli: true,
    serverActions: {
      bodySizeLimit: "50mb",
    },
    cpus: 1,
  },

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
    ],
  },
  allowedDevOrigins: ["local-origin.dev", "*.local-origin.dev", "127.0.0.1"],
  headers() {
    const cspHeader = buildContentSecurityPolicy({
      supabaseHostname: SUPABASE_HOSTNAME,
      cdnHostname: CDN_HOSTNAME,
      includeVercelToolbar: process.env.VERCEL_ENV === "preview",
      isDev: process.env.NODE_ENV === "development",
    })

    return [
      {
        source:
          "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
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
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ]
  },
}

export default nextConfig
