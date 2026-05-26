import { ImageResponse } from 'next/og'

export const runtime = 'edge'

export const alt = 'Pedie | Quality Refurbished Electronics in Kenya'
export const size = {
  width: 1200,
  height: 630,
}

export const contentType = 'image/png'

export default function OgImage() {
  return new ImageResponse(
    <div
      style={{
        background: 'linear-gradient(to bottom right, #09090b, #18181b)',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        position: 'relative',
      }}
    >
      {/* Background Radial Glow */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '800px',
          height: '800px',
          background:
            'radial-gradient(circle, rgba(34,197,94,0.12) 0%, rgba(34,197,94,0) 70%)',
          transform: 'translate(-50%, -50%)',
          display: 'flex',
        }}
      />

      {/* Content Card */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          zIndex: 10,
        }}
      >
        {/* Logo container */}
        <div
          style={{
            background: '#22c55e',
            width: '120px',
            height: '120px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '32px',
            marginBottom: '28px',
            boxShadow: '0 20px 40px -10px rgba(34, 197, 94, 0.4)',
          }}
        >
          {/* SVG Logo Icon Inline */}
          <svg
            viewBox='0 0 1000 1000'
            style={{
              width: '72px',
              height: '72px',
              color: 'white',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: '70px',
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            }}
          >
            <circle cx='500' cy='383.417' r='116.583' />
            <path d='M694.308,272.295c17.878,32.009 28.07,68.885 28.07,108.123c0,122.644 -99.571,222.215 -222.215,222.215c-42.72,0 -82.641,-12.081 -116.529,-33.01l0,166.165c0,58.548 -47.463,106.01 -106.01,106.01l-0,-463.306l0.333,0c1.036,-121.759 100.206,-220.289 222.207,-220.289c32.97,0 64.272,7.196 92.421,20.101' />
          </svg>
        </div>

        {/* Title */}
        <div
          style={{
            fontSize: '72px',
            fontWeight: 900,
            color: '#ffffff',
            marginBottom: '16px',
            letterSpacing: '-0.03em',
          }}
        >
          Pedie
        </div>

        {/* Tagline */}
        <div
          style={{
            fontSize: '32px',
            fontWeight: 500,
            color: '#9ca3af',
            marginBottom: '40px',
            textAlign: 'center',
            letterSpacing: '-0.01em',
          }}
        >
          Quality Refurbished Electronics in Kenya
        </div>

        {/* Badges */}
        <div
          style={{
            display: 'flex',
            gap: '16px',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              padding: '8px 20px',
              borderRadius: '9999px',
              fontSize: '18px',
              fontWeight: 600,
              color: '#e5e7eb',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            50-Point Inspected
          </div>
          <div
            style={{
              background: 'rgba(34, 197, 94, 0.12)',
              padding: '8px 20px',
              borderRadius: '9999px',
              fontSize: '18px',
              fontWeight: 600,
              color: '#22c55e',
              border: '1px solid rgba(34, 197, 94, 0.2)',
            }}
          >
            3-Month Warranty
          </div>
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              padding: '8px 20px',
              borderRadius: '9999px',
              fontSize: '18px',
              fontWeight: 600,
              color: '#e5e7eb',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            Nationwide Delivery
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
    }
  )
}
