import { AdminSidebar } from '@components/admin/sidebar'
import { requireAuth } from '@lib/auth'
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

  return (
    <div className='pedie-container py-8'>
      <div className='flex flex-col md:flex-row md:gap-8'>
        <AdminSidebar role={role} />
        <main className='min-w-0 flex-1'>{children}</main>
      </div>
    </div>
  )
}
