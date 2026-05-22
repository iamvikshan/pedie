import Link from 'next/link'

interface LogoProps {
  variant?: 'icon' | 'text' | 'full'
  className?: string
  iconClassName?: string
  textClassName?: string
  href?: string
}

export function Logo({
  variant = 'full',
  className = '',
  iconClassName = 'h-8 w-8',
  textClassName = 'text-2xl',
  href = '/',
}: LogoProps) {
  const showIcon = variant === 'icon' || variant === 'full'
  const showText = variant === 'text' || variant === 'full'

  return (
    <Link
      href={href}
      className={`group flex shrink-0 items-center gap-2 transition-transform active:scale-95 ${className}`}
      aria-label='Pedie Home'
    >
      {showIcon && (
        <LogoIcon
          className={`text-primary transition-colors group-hover:text-primary/80 ${iconClassName}`}
        />
      )}

      {showText && (
        <span
          className={`font-bold tracking-tight text-primary transition-colors group-hover:text-primary/80 ${textClassName}`}
        >
          Pedie
        </span>
      )}
    </Link>
  )
}

export function LogoIcon({
  className = '',
  style,
}: {
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <svg
      viewBox='0 0 1000 1000'
      className={className}
      xmlns='http://www.w3.org/2000/svg'
      style={{
        fillRule: 'evenodd',
        clipRule: 'evenodd',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        strokeMiterlimit: 1.5,
        ...style,
      }}
    >
      <circle
        cx='500'
        cy='383.417'
        r='116.583'
        style={{
          fill: 'currentColor',
          fillOpacity: 0,
          stroke: 'currentColor',
          strokeWidth: '66.67px',
        }}
      />
      <path
        d='M694.308,272.295c17.878,32.009 28.07,68.885 28.07,108.123c0,122.644 -99.571,222.215 -222.215,222.215c-42.72,0 -82.641,-12.081 -116.529,-33.01l0,166.165c0,58.548 -47.463,106.01 -106.01,106.01l-0,-463.306l0.333,0c1.036,-121.759 100.206,-220.289 222.207,-220.289c32.97,0 64.272,7.196 92.421,20.101'
        style={{
          fill: 'currentColor',
          fillOpacity: 0,
          stroke: 'currentColor',
          strokeWidth: '66.67px',
        }}
      />
      <path
        d='M592.583,122l48.7,97.4l-97.4,0l48.7,-97.4Z'
        style={{
          fill: 'currentColor',
          stroke: 'currentColor',
          strokeWidth: '16.67px',
        }}
      />
    </svg>
  )
}
