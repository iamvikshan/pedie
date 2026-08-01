import Link from "next/link"
import { DashboardActionCard } from "@/app/_account/account/_components/action-card"
import type { Profile } from "@app-types/banned/crm"
import { buttonVariants } from "@components/ui/button-variants"
import { cn } from "@utils/cn"
import { IconMapPin } from "@tabler/icons-react"

type DashboardShippingAddressProps = {
  profile: Profile | null
}

export function DashboardShippingAddress({
  profile,
}: DashboardShippingAddressProps) {
  const parsedAddress = profile?.address as {
    street?: string
    city?: string
    county?: string
    postal_code?: string
    country?: string
  } | null

  const hasAddress = parsedAddress?.country

  const formattedAddress = hasAddress
    ? [
        parsedAddress.street,
        parsedAddress.city,
        parsedAddress.county,
        parsedAddress.postal_code,
        parsedAddress.country,
      ]
        .filter(Boolean)
        .join(", ")
    : null

  return (
    <div className='md:col-span-1 flex flex-col gap-4 h-full'>
      <DashboardActionCard
        className='h-full'
        icon={<IconMapPin className='h-5 w-5' />}
        iconContainerClass='bg-info/10 text-info'
        title='Shipping Address'
        action={
          formattedAddress ? (
            <Link
              href='/account/settings'
              className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
            >
              Manage Settings
            </Link>
          ) : (
            <Link
              href='/account/settings'
              className={cn(buttonVariants({ variant: "ghost" }), "w-full")}
            >
              Add Address
            </Link>
          )
        }
      >
        {formattedAddress ? (
          <p className='text-sm text-muted-foreground leading-relaxed line-clamp-3'>
            {formattedAddress}
          </p>
        ) : (
          <p className='text-sm text-muted-foreground italic'>
            No default address set
          </p>
        )}
      </DashboardActionCard>
    </div>
  )
}
