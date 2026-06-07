import React from 'react'
import type { Profile } from '@app-types/user'
import { DashboardActionCard } from '@/components/account/ActionCard'
import { Button } from '@components/ui/button'
import { TbMapPin } from 'react-icons/tb'

interface DashboardShippingAddressProps {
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

  const hasAddress =
    parsedAddress &&
    (parsedAddress.street ||
      parsedAddress.city ||
      parsedAddress.county ||
      parsedAddress.country)

  const formattedAddress = hasAddress
    ? [
        parsedAddress.street,
        parsedAddress.city,
        parsedAddress.county,
        parsedAddress.postal_code,
        parsedAddress.country,
      ]
        .filter(Boolean)
        .join(', ')
    : null

  return (
    <div className='md:col-span-1 flex flex-col gap-4 h-full'>
      <DashboardActionCard
        className='h-full'
        icon={<TbMapPin className='h-5 w-5' />}
        iconContainerClass='bg-info/10 text-info'
        title='Shipping Address'
        action={
          formattedAddress ? (
            <Button
              variant='secondary'
              href='/account/settings'
              className='w-full'
            >
              Manage Settings
            </Button>
          ) : (
            <Button variant='ghost' href='/account/settings' className='w-full'>
              Add Address
            </Button>
          )
        }
      >
        {formattedAddress ? (
          <p className='text-sm text-ink-muted leading-relaxed line-clamp-3'>
            {formattedAddress}
          </p>
        ) : (
          <p className='text-sm text-ink-muted italic'>
            No default address set
          </p>
        )}
      </DashboardActionCard>
    </div>
  )
}
