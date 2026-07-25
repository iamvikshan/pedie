import type { ComponentProps } from "react"

/**
 * shadcn-style Card family. Resolves through the unified semantic tokens
 * (`card`, `card-foreground`, `muted-foreground`, `border`) per DESIGN.md, so it
 * themes light/dark automatically — no raw hex. Shared primitive: usable by any
 * area, and the reference implementation lives in the /elpida admin.
 */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      className={`rounded-lg border border-border bg-card text-card-foreground shadow-sm ${className}`}
      {...props}
    />
  )
}

export function CardHeader({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return <div className={`flex flex-col gap-1.5 p-6 ${className}`} {...props} />
}

export function CardTitle({ className = "", ...props }: ComponentProps<"h3">) {
  return (
    <h3
      className={`font-heading text-lg leading-none font-bold tracking-tight ${className}`}
      {...props}
    />
  )
}

export function CardDescription({
  className = "",
  ...props
}: ComponentProps<"p">) {
  return (
    <p className={`text-sm text-muted-foreground ${className}`} {...props} />
  )
}

export function CardContent({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return <div className={`p-6 pt-0 ${className}`} {...props} />
}

export function CardFooter({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div className={`flex items-center p-6 pt-0 ${className}`} {...props} />
  )
}
