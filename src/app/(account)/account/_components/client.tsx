"use client"

import React, { useEffect, useState } from "react"
import { TbShoppingBag } from "react-icons/tb"
import { Button } from "@/components/ui/button"
import { DashboardActionCard } from "@/app/(account)/account/_components/action-card"
import { createClient } from "@lib/supabase/client"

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
      icon={<TbShoppingBag className='h-5 w-5' />}
      iconContainerClass='bg-primary/10 text-primary'
      title='Active Order'
      action={
        itemCount !== null && itemCount > 0 ? (
          <Button variant='primary' href='/checkout' className='w-full'>
            Checkout Now
          </Button>
        ) : (
          <Button variant='secondary' href='/shop' className='w-full'>
            Shop
          </Button>
        )
      }
    >
      <p className='text-sm text-ink-muted'>
        {itemCount === null
          ? "Loading..."
          : itemCount === 1
            ? "1 item in your order"
            : `${itemCount} items in your order`}
      </p>
    </DashboardActionCard>
  )
}
