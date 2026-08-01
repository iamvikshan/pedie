import {
  IconPackage,
  IconTruckDelivery,
  IconShieldCheck,
} from "@tabler/icons-react"

type IncludesListProps = {
  includes: string[] | null
  warrantyMonths: number
}

export function IncludesList({ includes, warrantyMonths }: IncludesListProps) {
  // Always include Warranty and Delivery as standard base items
  const baseItems = [
    {
      icon: <IconShieldCheck className='h-4 w-4 text-primary' />,
      text:
        warrantyMonths > 0 ? `${warrantyMonths}-Month Warranty` : "No Warranty",
    },
    {
      icon: <IconTruckDelivery className='h-4 w-4 text-primary' />,
      text: "Free Delivery",
    },
  ]

  // Add any offer-specific hardware (Charger, Box, etc.)
  const hardwareItems = (includes ?? []).map(item => ({
    icon: <IconPackage className='h-4 w-4 text-muted-foreground' />,
    text: item,
  }))

  const allItems = [...baseItems, ...hardwareItems]

  return (
    <div className='flex flex-col gap-2 pt-3 border-t border-border/50'>
      <span className='text-xs font-bold uppercase tracking-widest text-foreground'>
        What&apos;s in the box
      </span>
      <ul className='grid grid-cols-2 gap-2'>
        {allItems.map((item, idx) => (
          <li
            key={idx}
            className='flex items-center gap-2 text-xs font-medium text-muted-foreground'
          >
            {item.icon}
            <span className='truncate'>{item.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
