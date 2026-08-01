"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import {
  IconLayoutDashboard,
  IconPackage,
  IconCreditCard,
  IconSettings,
} from "@tabler/icons-react"
import { AnimatePresence, motion } from "motion/react"
import { GlassDock, DockItem } from "@components/ui/glass-dock"
import { createClient } from "@lib/supabase/client"

export function SegmentedDock() {
  const pathname = usePathname()
  const [activeOrderCount, setActiveOrderCount] = useState<number | null>(null)

  useEffect(() => {
    async function fetchCount() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data: order } = await supabase
        .from("orders")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "draft")
        .single()

      if (order?.id) {
        const { count } = await supabase
          .from("order_items")
          .select("id", { count: "exact", head: true })
          .eq("order_id", order.id)

        setActiveOrderCount(count ?? 0)
      } else {
        setActiveOrderCount(0)
      }
    }

    fetchCount()
  }, [])

  const displayCount = activeOrderCount ?? 0

  const [isExpanded, setIsExpanded] = useState(false)
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
      hoverTimeoutRef.current = null
    }
    setIsExpanded(true)
  }

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsExpanded(false)
    }, 300)
  }

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current)
      }
    }
  }, [])

  const navItems = [
    { href: "/account", label: "Dashboard", icon: IconLayoutDashboard },
    { href: "/account/orders", label: "Orders", icon: IconPackage },
    {
      href: "/checkout",
      label: "Checkout",
      icon: IconCreditCard,
      showBadge: true,
    },
    { href: "/account/settings", label: "Settings", icon: IconSettings },
  ]

  const desktopVariants = {
    collapsed: { width: 56 },
    expanded: { width: 180 },
  }

  return (
    <>
      {/* Mobile Segmented Dock */}
      <GlassDock
        variant='default'
        pill={true}
        className='fixed bottom-6 left-1/2 -translate-x-1/2 w-fit justify-around z-50 md:hidden rounded-full'
      >
        <AnimatePresence mode='popLayout'>
          {navItems.map(item => {
            const IconComponent = item.icon
            const isActive = pathname === item.href

            const innerContent = (
              <>
                <div className='relative flex items-center justify-center flex-shrink-0'>
                  <IconComponent className='h-5 w-5' />
                  {item.showBadge && displayCount > 0 && (
                    <span className='absolute -top-1.5 -right-1.5 flex h-3 w-3'>
                      <span className='animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75'></span>
                      <span className='relative inline-flex rounded-full h-3 w-3 bg-primary'></span>
                    </span>
                  )}
                </div>
                {isActive && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.3 }}
                    className='overflow-hidden whitespace-nowrap text-xs font-semibold'
                  >
                    {item.label}
                  </motion.span>
                )}
              </>
            )

            const itemClassName = `transition-all duration-300 flex items-center ${
              isActive
                ? "bg-foreground text-card px-4 rounded-full w-auto gap-2"
                : "w-10 justify-center"
            }`

            return (
              <DockItem
                key={item.href}
                as={Link}
                href={item.href}
                variant='default'
                className={itemClassName}
                aria-label={item.label}
              >
                {innerContent}
              </DockItem>
            )
          })}
        </AnimatePresence>
      </GlassDock>

      {/* Desktop Segmented Dock (Expanding on Hover) */}
      <GlassDock
        variant='default'
        variants={desktopVariants}
        animate={isExpanded ? "expanded" : "collapsed"}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`hidden md:flex fixed left-6 top-1/2 -translate-y-1/2 flex-col gap-3 py-4 z-50 rounded-3xl ${
          isExpanded ? "items-start px-4" : "items-center px-3"
        }`}
      >
        {navItems.map(item => {
          const IconComponent = item.icon
          const isActive = pathname === item.href

          const innerContent = (
            <>
              <div className='relative flex items-center justify-center flex-shrink-0'>
                <IconComponent className='h-5 w-5' />
                {item.showBadge && displayCount > 0 && (
                  <span className='absolute -top-1.5 -right-1.5 flex h-3 w-3'>
                    <span className='animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75'></span>
                    <span className='relative inline-flex rounded-full h-3 w-3 bg-primary'></span>
                  </span>
                )}
              </div>
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{
                  opacity: isExpanded ? 1 : 0,
                  width: isExpanded ? "auto" : 0,
                }}
                transition={{ duration: 0.2 }}
                className='hidden md:inline-block overflow-hidden whitespace-nowrap text-sm font-medium'
              >
                {item.label}
              </motion.span>
            </>
          )

          const itemClassName = `md:transition-all md:duration-300 ${
            isActive ? "bg-foreground text-card rounded-xl" : ""
          } ${
            isExpanded
              ? "md:w-full md:justify-start md:px-3 md:gap-3"
              : "md:w-8 md:justify-center md:px-0 md:gap-0"
          }`

          return (
            <DockItem
              key={item.href}
              as={Link}
              href={item.href}
              variant='default'
              className={itemClassName}
              aria-label={item.label}
            >
              {innerContent}
            </DockItem>
          )
        })}
      </GlassDock>
    </>
  )
}
