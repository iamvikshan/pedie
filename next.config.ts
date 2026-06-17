import type { NextConfig } from 'next'
import { CDN_URL } from './src/config'

const supabaseHostname = new URL(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://localhost'
).hostname

// Safely parse the CDN URL
const cdnHostname = new URL(CDN_URL).hostname

const nextConfig: NextConfig = {
  output: 'standalone',

  reactCompiler: true,

  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
    cpus: 1,
  },

  // Prevent Next.js from aggressively bundling Sharp's C++ binaries
  serverExternalPackages: ['sharp'],

  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: supabaseHostname,
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: cdnHostname,
      },
      {
        protocol: 'https',
        hostname: '**.swappa.com',
      },
      {
        protocol: 'https',
        hostname: '**.backmarket.com',
      },
      {
        protocol: 'https',
        hostname: '**.reebelo.com',
      },
      {
        protocol: 'https',
        hostname: '**.jijistatic.com',
      },
      {
        protocol: 'https',
        hostname: '**.jiji.co.ke',
      },
    ],
  },
  allowedDevOrigins: ['local-origin.dev', '*.local-origin.dev', '127.0.0.1'],
}

export default nextConfig
