import type { Metadata } from "next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@components/ui/card"

export const metadata: Metadata = { title: "Dashboard" }

const KPIS = [
  { label: "Orders today", hint: "awaiting fulfilment" },
  { label: "Revenue · KES", hint: "cleared payments" },
  { label: "Units in stock", hint: "graded & listed" },
  { label: "Open RMAs", hint: "returns in flight" },
]

export default function ElpidaDashboardPage() {
  return (
    <div className='mx-auto max-w-7xl space-y-8'>
      <header className='space-y-1'>
        <h1 className='font-heading text-3xl font-extrabold tracking-tight text-foreground'>
          Dashboard
        </h1>
        <p className='text-sm text-muted-foreground'>
          The back office is scaffolded. Modules light up as they ship through
          v0.0.0-alpha.3.
        </p>
      </header>

      <section className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        {KPIS.map(kpi => (
          <Card key={kpi.label}>
            <CardHeader>
              <CardDescription>{kpi.label}</CardDescription>
              <CardTitle className='font-mono text-3xl'>—</CardTitle>
            </CardHeader>
            <CardContent>
              <p className='text-xs text-muted-foreground'>{kpi.hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Welcome to elpida</CardTitle>
          <CardDescription>
            Pedie&apos;s staff back office — orders, units, payments,
            deliveries, catalog, and more.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-sm text-muted-foreground'>
          <p>
            This shell is the reference implementation of the unified design
            system (DESIGN.md). Navigation reflects the planned module map;
            items marked{" "}
            <span className='font-medium text-foreground'>soon</span> arrive as
            their modules are built. Access is gated to staff by role.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
