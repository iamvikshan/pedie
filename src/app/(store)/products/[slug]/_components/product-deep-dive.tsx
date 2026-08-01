import type { Json } from "@app-types/supabase"

export type ProductDeepDiveProps = {
  description: string | null
  specs: Json
}

function isRecord(value: Json | null): value is Record<string, Json> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function formatSpec(value: Json | null | undefined): string {
  if (value === null || value === undefined) return ""
  if (Array.isArray(value)) return value.map(String).join(", ")
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([k, v]) => {
        const valStr =
          typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)
        return `${k}: ${valStr}`
      })
      .join(", ")
  }
  return String(value)
}

export function ProductDeepDive({ description, specs }: ProductDeepDiveProps) {
  const hasOverview = description && description.length > 0
  const hasSpecs = specs && isRecord(specs) && Object.keys(specs).length > 0

  if (!hasOverview && !hasSpecs) return null

  return (
    <div className='grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8'>
      {/* OVERVIEW SECTION */}
      {hasOverview && (
        <div
          className={`flex flex-col gap-6 rounded-3xl border border-border/50 bg-muted/30 p-8 shadow-xs lg:p-12 ${
            !hasSpecs ? "lg:col-span-3" : "lg:col-span-2"
          }`}
        >
          <h2 className='text-2xl font-extrabold tracking-tight text-foreground md:text-3xl'>
            Overview
          </h2>
          <p className='text-base leading-relaxed text-muted-foreground md:text-lg whitespace-pre-wrap'>
            {description}
          </p>
        </div>
      )}

      {/* TECH SPECS SECTION */}
      {hasSpecs && (
        <div
          className={`flex flex-col rounded-3xl border border-border/50 bg-muted/30 p-8 shadow-xs ${
            !hasOverview ? "lg:col-span-3" : "lg:col-span-1"
          }`}
        >
          <h2 className='mb-6 text-xl font-extrabold tracking-tight text-foreground'>
            Tech Specs
          </h2>
          <dl className='flex flex-col'>
            {Object.entries(specs).map(([key, value], index) => {
              const isLast = index === Object.keys(specs).length - 1
              return (
                <div
                  key={key}
                  className={`flex items-start justify-between gap-4 py-3 ${
                    !isLast ? "border-b border-border/50" : ""
                  }`}
                >
                  <dt className='text-sm font-medium capitalize text-muted-foreground shrink-0 pt-0.5'>
                    {key.replace(/_/g, " ")}
                  </dt>
                  <dd className='text-sm font-bold text-foreground text-right text-wrap break-words'>
                    {formatSpec(value)}
                  </dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}
    </div>
  )
}
