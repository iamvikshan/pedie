"use client"

import { useCallback } from "react"
import { useTheme } from "@teispace/next-themes"
import { IconBell, IconMoon, IconSearch, IconSun } from "@tabler/icons-react"
import { useAuth } from "@/providers/auth-provider"
import { Button } from "@components/ui/button"
import { Separator } from "@components/ui/separator"
import { Avatar, AvatarFallback } from "@components/ui/avatar"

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
      <Button
        variant='outline'
        className='max-w-sm flex-1 justify-start bg-muted/50 font-normal text-muted-foreground hover:bg-muted'
      >
        <IconSearch className='h-4 w-4 shrink-0' aria-hidden />
        <span className='flex-1 text-left'>Search…</span>
        <kbd className='hidden rounded border border-border px-1.5 font-mono text-[10px] text-muted-foreground sm:inline'>
          ⌘K
        </kbd>
      </Button>

      <div className='flex-1 md:hidden' />

      <Button
        variant='ghost'
        size='icon'
        aria-label='Notifications'
        className='text-muted-foreground hover:text-foreground'
      >
        <IconBell aria-hidden />
      </Button>

      <Button
        variant='ghost'
        size='icon'
        aria-label='Toggle theme'
        onClick={toggleTheme}
        className='text-muted-foreground hover:text-foreground'
      >
        {isDark ? <IconSun aria-hidden /> : <IconMoon aria-hidden />}
      </Button>

      <div className='mx-1 h-6'>
        <Separator orientation='vertical' />
      </div>

      <div className='flex items-center gap-2'>
        <Avatar className='size-8'>
          <AvatarFallback className='bg-primary text-xs font-bold text-primary-foreground'>
            {initial}
          </AvatarFallback>
        </Avatar>
        <span className='hidden text-sm font-medium text-foreground sm:inline'>
          {name}
        </span>
      </div>
    </header>
  )
}
