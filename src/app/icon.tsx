import { ImageResponse } from 'next/og'
import { LogoIcon } from '@components/ui/logo'

export const runtime = 'edge'

export const size = {
  width: 32,
  height: 32,
}
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        background: '#10b981',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '8px',
        padding: '4px',
      }}
    >
      <LogoIcon
        style={{
          width: '100%',
          height: '100%',
          color: 'white',
        }}
      />
    </div>,
    {
      ...size,
    }
  )
}
