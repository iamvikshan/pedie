"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { IconShoppingBag } from "@tabler/icons-react"
import { buttonVariants } from "@components/ui/button-variants"
import { DashboardActionCard } from "@/app/_account/account/_components/action-card"
import { createClient } from "@lib/supabase/client"
import { cn } from "@utils/cn"

/**
 * Client-side card component that displays the user's active order status.
 */
export function DashboardOrderCard() {
  const [itemCount, setItemCount] = useState<number | null>(null)

  useEffect(() => {
    async function fetchItemCount() {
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

        setItemCount(count ?? 0)
      } else {
        setItemCount(0)
      }
    }

    fetchItemCount()
  }, [])

  return (
    <DashboardActionCard
      icon={<IconShoppingBag className='h-5 w-5' />}
      iconContainerClass='bg-primary/10 text-primary'
      title='Your Bag'
      action={
        itemCount !== null && itemCount > 0 ? (
          <Link
            href='/checkout'
            className={cn(buttonVariants({ variant: "default" }), "w-full")}
          >
            Checkout Now
          </Link>
        ) : (
          <Link
            href='/shop'
            className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
          >
            Shop
          </Link>
        )
      }
    >
      <p className='text-sm text-muted-foreground'>
        {itemCount === null
          ? "Loading..."
          : itemCount === 1
            ? "1 item in your bag"
            : `${itemCount} items in your bag`}
      </p>
    </DashboardActionCard>
  )
}
