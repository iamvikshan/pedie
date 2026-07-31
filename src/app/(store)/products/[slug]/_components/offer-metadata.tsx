import {
  IconAlertCircle,
  IconCheck,
  IconAlertTriangle,
  IconBatteryCharging,
} from "@tabler/icons-react"
import type { z } from "@schemas/supazod"
import type { offerMetadataSchema } from "@schemas/offers"

type OfferMetadataProps = {
  metadata: z.infer<typeof offerMetadataSchema> | null | undefined
}

function hasMetadataContent(
  metadata: z.infer<typeof offerMetadataSchema>,
): boolean {
  const { cosmetic_notes, defects, highlights, battery_cycle_count } = metadata
  return (
    cosmetic_notes != null ||
    (defects?.length ?? 0) > 0 ||
    (highlights?.length ?? 0) > 0 ||
    battery_cycle_count != null
  )
}

export function OfferMetadata({ metadata }: OfferMetadataProps) {
  if (!metadata) return null

  const { cosmetic_notes, defects, highlights, battery_cycle_count } = metadata

  if (!hasMetadataContent(metadata)) return null

  return (
    <div className='mt-4 flex flex-col gap-4 rounded-2xl bg-muted/30 p-5 border border-border/50'>
      {/* 1. Cosmetic Notes */}
      {cosmetic_notes && (
        <div className='flex gap-3'>
          <IconAlertCircle className='h-5 w-5 shrink-0 text-primary mt-0.5' />
          <div className='flex flex-col gap-1'>
            <span className='text-xs font-bold text-foreground uppercase tracking-wider'>
              Cosmetic Notes
            </span>
            <p className='text-sm text-muted-foreground leading-relaxed'>
              {cosmetic_notes}
            </p>
          </div>
        </div>
      )}

      {/* 2. Highlights */}
      {highlights && highlights.length > 0 && (
        <div className='flex gap-3'>
          <IconCheck className='h-5 w-5 shrink-0 text-success mt-0.5' />
          <div className='flex flex-col gap-1'>
            <span className='text-xs font-bold text-foreground uppercase tracking-wider'>
              Highlights
            </span>
            <ul className='flex flex-col gap-1.5 list-disc pl-4 mt-1'>
              {highlights.map((h, i) => (
                <li key={i} className='text-sm text-muted-foreground'>
                  {h}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 3. Known Defects */}
      {defects && defects.length > 0 && (
        <div className='flex gap-3'>
          <IconAlertTriangle className='h-5 w-5 shrink-0 text-destructive mt-0.5' />
          <div className='flex flex-col gap-1'>
            <span className='text-xs font-bold text-foreground uppercase tracking-wider'>
              Known Defects
            </span>
            <ul className='flex flex-col gap-1.5 list-disc pl-4 mt-1'>
              {defects.map((d, i) => (
                <li key={i} className='text-sm text-destructive/80'>
                  {d}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 4. Battery Stats */}
      {battery_cycle_count !== undefined && battery_cycle_count !== null && (
        <div className='flex items-center gap-3 pt-2 border-t border-border/30'>
          <IconBatteryCharging className='h-5 w-5 shrink-0 text-muted-foreground' />
          <span className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
            Battery Cycle Count:{" "}
            <span className='font-mono font-bold text-foreground'>
              {battery_cycle_count}
            </span>
          </span>
        </div>
      )}
    </div>
  )
}
