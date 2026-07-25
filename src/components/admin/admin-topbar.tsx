"use client"

import { useCallback } from "react"
import { useTheme } from "@teispace/next-themes"
import { TbBell, TbMoon, TbSearch, TbSun } from "react-icons/tb"
import { useAuth } from "@/providers/auth-provider"
import { Separator } from "@components/ui/separator"

/**
 * The /elpida top bar: command trigger (stub), notifications, theme toggle, and
 * the signed-in staff chip. Opaque persistent chrome (no glass) per DESIGN.md.
 */
export function AdminTopbar() {
  const { resolvedTheme, setTheme } = useTheme()
  const { profile, user } = useAuth()

  const isDark = resolvedTheme === "dark"
  const name = profile?.first_name ?? user?.email ?? "Staff"
  const initial = name.slice(0, 1).toUpperCase()

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? "light" : "dark")
  }, [isDark, setTheme])

  return (
    <header className='sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background px-4 md:px-6'>
      <button
        type='button'
        className='flex h-9 max-w-sm flex-1 items-center gap-2 rounded-lg border border-input bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted'
      >
        <TbSearch className='h-4 w-4 shrink-0' aria-hidden />
        <span className='flex-1 text-left'>Search…</span>
        <kbd className='hidden rounded border border-border px-1.5 font-mono text-[10px] text-muted-foreground sm:inline'>
          ⌘K
        </kbd>
      </button>

      <div className='flex-1 md:hidden' />

      <button
        type='button'
        aria-label='Notifications'
        className='grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
      >
        <TbBell className='h-[18px] w-[18px]' aria-hidden />
      </button>

      <button
        type='button'
        aria-label='Toggle theme'
        onClick={toggleTheme}
        className='grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
      >
        {isDark ? (
          <TbSun className='h-[18px] w-[18px]' aria-hidden />
        ) : (
          <TbMoon className='h-[18px] w-[18px]' aria-hidden />
        )}
      </button>

      <div className='mx-1 h-6'>
        <Separator orientation='vertical' />
      </div>

      <div className='flex items-center gap-2'>
        <span className='grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground'>
          {initial}
        </span>
        <span className='hidden text-sm font-medium text-foreground sm:inline'>
          {name}
        </span>
      </div>
    </header>
  )
}
