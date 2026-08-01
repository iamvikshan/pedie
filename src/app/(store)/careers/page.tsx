import { IconBriefcase } from "@tabler/icons-react"

export const metadata = {
  title: "Careers — Pedie",
  description:
    "Join the Pedie team and help make premium tech accessible to everyone.",
}

export default function CareersPage() {
  return (
    <section className='flex min-h-[60vh] flex-col items-center justify-center px-4 text-center'>
      <IconBriefcase className='h-16 w-16 text-muted-foreground mb-6' />
      <h1 className='text-3xl font-bold text-foreground mb-3'>Careers</h1>
      <p className='max-w-md text-muted-foreground mb-6'>
        Join the Pedie team and help make premium tech accessible to everyone.
      </p>
      <span className='inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary'>
        Coming Soon
      </span>
    </section>
  )
}
