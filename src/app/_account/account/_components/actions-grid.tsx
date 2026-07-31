import React from "react"
import Link from "next/link"
import { DashboardActionCard } from "@/app/_account/account/_components/action-card"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { IconArrowsExchange, IconTool, IconLayoutDashboard } from "@tabler/icons-react"

type DashboardActionsGridProps = {
  className?: string
  role?: string | undefined
}

export function DashboardActionsGrid({
  className = "",
  role,
}: DashboardActionsGridProps) {
  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-1 gap-4 h-full ${className}`}
    >
      {role === "admin" && (
        <DashboardActionCard
          icon={<IconLayoutDashboard className='h-5 w-5' />}
          iconContainerClass='bg-primary/10 text-primary'
          title='Admin Dashboard'
          action={
            <Link
              href='/admin'
              className={cn(buttonVariants({ variant: "default" }), "w-full")}
            >
              Admin Dashboard
            </Link>
          }
        >
          <p className='text-sm text-muted-foreground line-clamp-2'>
            Manage products, brands, categories, and sync sheets.
          </p>
        </DashboardActionCard>
      )}
      <DashboardActionCard
        icon={<IconArrowsExchange className='h-5 w-5' />}
        iconContainerClass='bg-info/10 text-info'
        title='Trade-In'
        action={
          <Link
            href='/trade-in'
            className={cn(buttonVariants({ variant: "default" }), "w-full")}
          >
            Trade-In
          </Link>
        }
      >
        <p className='text-sm text-muted-foreground line-clamp-2'>
          Trade in your old tech for cash or store credit.
        </p>
      </DashboardActionCard>
      <DashboardActionCard
        icon={<IconTool className='h-5 w-5' />}
        iconContainerClass='bg-warning/10 text-warning'
        title='Book a Repair'
        action={
          <Link
            href='/repairs'
            className={cn(buttonVariants({ variant: "default" }), "w-full")}
          >
            Book Repair
          </Link>
        }
      >
        <p className='text-sm text-muted-foreground line-clamp-2'>
          Book certified expert repairs for your electronics.
        </p>
      </DashboardActionCard>
    </div>
  )
}
