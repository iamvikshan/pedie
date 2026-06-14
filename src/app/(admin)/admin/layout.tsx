import { AdminWorkspaceShell } from '@components/admin/layout/adminWorkspaceShell'
import { requireAuth, getProfile } from '@lib/auth'
import { getUserRole } from '@lib/auth/admin'
import { isStaffRole } from '@lib/auth/roles'
import { redirect } from 'next/navigation'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireAuth()
  const role = await getUserRole(user.id)

  if (!role || !isStaffRole(role)) {
    redirect('/')
  }

  const profile = await getProfile()
  if (!profile) redirect('/')

  return (
    <div className='admin-workspace h-screen w-full overflow-hidden bg-background text-ink'>
      <AdminWorkspaceShell role={role} profile={profile}>
        {children}
      </AdminWorkspaceShell>
    </div>
  )
}
