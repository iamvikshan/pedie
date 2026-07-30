"use client"

import { useTheme } from "@teispace/next-themes"
import { useCallback, useSyncExternalStore } from "react"
import { TbMoonFilled, TbSun } from "react-icons/tb"
import { Toggle } from "@components/ui/toggle"
import { Skeleton } from "@components/ui/skeleton"

const emptySubscribe = () => () => {
  // INTENTIONAL: no-op unsubscribe — useSyncExternalStore requires a return
}

type ThemeToggleProps = {
  variant?: "default" | "menuRow"
}

/**
 * Theme toggle on the coss Toggle primitive. The icon variant is a pressed/
 * unpressed Toggle (sun/moon); the menuRow variant keeps the account-menu row
 * with the current theme label.
 */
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
      return <Skeleton className='h-10 w-full rounded-xl' />
    }
    return <div className='h-9 w-9' />
  }

  if (variant === "menuRow") {
    return (
      <button
        type='button'
        onClick={handleToggle}
        className='group flex w-full items-center justify-between rounded-xl px-3 py-2 transition-colors hover:bg-muted'
        aria-label='Toggle theme'
      >
        <span className='flex items-center gap-3 text-sm font-medium text-foreground'>
          {isDark ? (
            <TbMoonFilled className='h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground' />
          ) : (
            <TbSun className='h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground' />
          )}
          Theme
        </span>
        <span className='text-xs capitalize text-muted-foreground'>
          {resolvedTheme}
        </span>
      </button>
    )
  }

  return (
    <Toggle
      pressed={isDark}
      onPressedChange={handleToggle}
      variant='default'
      size='default'
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? <TbSun /> : <TbMoonFilled />}
    </Toggle>
  )
}
