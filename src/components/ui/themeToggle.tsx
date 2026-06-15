'use client'

import { useTheme } from '@teispace/next-themes'
import { useSyncExternalStore } from 'react'
import { TbMoonFilled, TbSun } from 'react-icons/tb'

const emptySubscribe = () => () => {}

type ThemeToggleProps = {
  variant?: 'default' | 'menuRow'
}

export function ThemeToggle({ variant = 'default' }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!mounted) {
    if (variant === 'menuRow') {
      return (
        <div className='h-10 w-full rounded-xl bg-surface-variant/20 animate-pulse' />
      )
    }
    return <div className='h-9 w-9' /> // Placeholder to prevent layout shift
  }

  const isDark = resolvedTheme === 'dark'

  if (variant === 'menuRow') {
    return (
      <button
        type='button'
        onClick={() => {
          setTheme(isDark ? 'light' : 'dark')
        }}
        className='flex items-center justify-between w-full px-3 py-2 rounded-xl hover:bg-surface-variant transition-colors group'
        aria-label='Toggle theme'
      >
        <span className='flex items-center gap-3 text-sm font-medium text-ink'>
          {resolvedTheme === 'dark' ? (
            <TbMoonFilled className='h-4 w-4 text-ink-muted group-hover:text-ink transition-colors' />
          ) : (
            <TbSun className='h-4 w-4 text-ink-muted group-hover:text-ink transition-colors' />
          )}
          Theme
        </span>
        <span className='text-xs text-ink-muted capitalize'>
          {resolvedTheme}
        </span>
      </button>
    )
  }

  return (
    <button
      type='button'
      onClick={() => {
        setTheme(isDark ? 'light' : 'dark')
      }}
      className='flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-variant/80 transition-colors'
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <TbSun className='h-5 w-5' />
      ) : (
        <TbMoonFilled className='h-5 w-5' />
      )}
    </button>
  )
}
