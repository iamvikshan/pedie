"use client"

import { useTheme } from "@teispace/next-themes"
import { useCallback, useSyncExternalStore } from "react"
import { IconMoonFilled, IconSun } from "@tabler/icons-react"

const emptySubscribe = () => () => {
  // INTENTIONAL: no-op unsubscribe — useSyncExternalStore requires a return
}

type ThemeToggleProps = {
  variant?: "default" | "menuRow"
}

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const isDark = resolvedTheme === "dark"

  const handleToggle = useCallback(() => {
    setTheme(isDark ? "light" : "dark")
  }, [setTheme, isDark])

  if (!mounted) {
    if (variant === "menuRow") {
      return (
        <div className='h-10 w-full rounded-xl bg-muted/20 animate-pulse' />
      )
    }
    return <div className='h-9 w-9' />
  }

  if (variant === "menuRow") {
    return (
      <button
        type='button'
        onClick={handleToggle}
        className='flex items-center justify-between w-full px-3 py-2 rounded-xl hover:bg-muted transition-colors group'
        aria-label='Toggle theme'
      >
        <span className='flex items-center gap-3 text-sm font-medium text-foreground'>
          {isDark ? (
            <IconMoonFilled className='h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors' />
          ) : (
            <IconSun className='h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors' />
          )}
          Theme
        </span>
        <span className='text-xs text-muted-foreground capitalize'>
          {resolvedTheme}
        </span>
      </button>
    )
  }

  return (
    <button
      type='button'
      onClick={handleToggle}
      className='flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors'
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <IconSun className='h-5 w-5' />
      ) : (
        <IconMoonFilled className='h-5 w-5' />
      )}
    </button>
  )
}
