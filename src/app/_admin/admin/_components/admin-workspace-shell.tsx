"use client"

import { AdminCommandPalette } from "@/app/_admin/admin/_components/command-palette"
import { PimTrigger } from "@/app/_admin/admin/_components/pim-trigger"
import { AdminSidebar } from "@/app/_admin/admin/_components/sidebar"
import { UniversalImporter } from "@/app/_admin/admin/_components/universal-importer"
import { Logo } from "@/components/ui/logo"
import type { Profile, UserRole } from "@app-types/banned/crm"
import { ThemeToggle } from "@components/ui/theme-toggle"
import React, { useState } from "react"
import { TbLayoutSidebarRightCollapse, TbSearch } from "react-icons/tb"
import { AdminUserMenuDropdown } from "./admin-user-menu-dropdown"

type AdminWorkspaceShellProps = {
  children: React.ReactNode
  role: UserRole
  profile: Profile
}

export function AdminWorkspaceShell({
  children,
  role,
  profile,
}: AdminWorkspaceShellProps) {
  const [collapsed, setCollapsed] = useState(false)

  // Dispatches synthetic keyboard event to open Command Palette cleanly
  const openCommandPalette = () => {
    const event = new KeyboardEvent("keydown", {
      key: "k",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    window.dispatchEvent(event)
  }

  return (
    <>
      <AdminCommandPalette />
      <UniversalImporter />

      <div className='flex h-full w-full bg-background overflow-hidden'>
        {/* Zone 1: Sidebar */}
        <aside
          className={`flex flex-col border-r border-border bg-surface transition-all duration-200 shrink-0 ${
            collapsed ? "w-16" : "w-60"
          } hidden md:flex z-10`}
        >
          {/* Logo Matrix */}
          <div className='flex h-14 items-center px-4 border-b border-border shrink-0 justify-center'>
            {collapsed ? (
              <Logo variant='icon' className='h-6 w-auto' />
            ) : (
              <Logo className='h-6 w-auto' />
            )}
          </div>

          {/* Navigation */}
          <div className='flex-1 overflow-y-auto p-3 custom-scrollbar'>
            <AdminSidebar role={role} collapsed={collapsed} />
          </div>

          {/* Bottom Area: Collapse Toggle & Profile */}
          <div className='flex flex-col gap-2 p-3 border-t border-border shrink-0'>
            <button
              type='button'
              onClick={() => {
                setCollapsed(!collapsed)
              }}
              className={`flex items-center h-10 rounded-lg text-sm text-ink-muted hover:bg-surface-variant/50 hover:text-ink transition-colors ${
                collapsed ? "justify-center" : "gap-3 px-3"
              }`}
            >
              <TbLayoutSidebarRightCollapse
                className={`size-5 shrink-0 transition-transform ${collapsed ? "rotate-180" : ""}`}
              />
              {!collapsed && <span>Collapse</span>}
            </button>
            <div
              className={`flex items-center ${collapsed ? "justify-center" : "px-1"}`}
            >
              <AdminUserMenuDropdown profile={profile} />
            </div>
          </div>
        </aside>

        {/* Zones 2 & 3: Main Workspace */}
        <div className='flex flex-col flex-1 h-full min-w-0'>
          {/* Zone 2: Global Header */}
          <header className='flex h-14 items-center justify-between border-b border-border bg-surface px-6 shrink-0'>
            {/* Mobile Sidebar Toggle (only visible on mobile) */}
            <div className='md:hidden flex items-center'>
              <AdminSidebar role={role} />
            </div>

            <div className='flex-1 flex items-center justify-center gap-4 ml-4 md:ml-0'>
              {/* Command Palette Trigger */}
              <button
                type='button'
                onClick={openCommandPalette}
                className='flex w-full max-w-sm items-center justify-between rounded-full border border-border bg-surface-variant/40 px-3 py-1.5 text-sm text-ink-muted hover:border-border/80 transition-colors cursor-pointer'
              >
                <span className='flex items-center gap-2'>
                  <TbSearch className='h-4 w-4' />
                  <span>Search admin...</span>
                </span>
                <kbd className='pointer-events-none select-none rounded bg-border px-1.5 py-0.5 text-[10px] font-mono font-medium'>
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right: Actions */}
            <div className='flex items-center gap-3 shrink-0'>
              {/* Mobile Profile Display */}
              <div className='md:hidden flex items-center'>
                <AdminUserMenuDropdown profile={profile} />
              </div>
              <PimTrigger />
              <ThemeToggle />
            </div>
          </header>

          {/* Zone 3: Main Stage */}
          <main className='flex flex-col flex-1 min-h-0 overflow-y-auto p-6 bg-background custom-scrollbar'>
            {/* Page Content */}
            {children}
          </main>
        </div>
      </div>
    </>
  )
}
