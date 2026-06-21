import { requireAuth, getProfile } from "@lib/auth"
import { SpatialEscapeHatch } from "@/app/(account)/account/_components/back"
import { SegmentedDock } from "@/app/(account)/account/_components/dock"
import { SpatialUserAnchor } from "@/components/ui/user-anchor"

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAuth()
  const profile = await getProfile()

  return (
    <div className='pedie-container py-24 md:py-12 md:pl-32 lg:pl-40 pb-32 relative'>
      <SpatialEscapeHatch />
      <SegmentedDock />
      {profile && <SpatialUserAnchor profile={profile} />}

      {/* Main content */}
      <main className='min-w-0 flex-1'>{children}</main>
    </div>
  )
}
