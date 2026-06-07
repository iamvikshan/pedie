import StagingDashboardClient from './client'

export const metadata = {
  title: 'Staging Area | Admin',
  description:
    'Review and validate imported inventory listings prior to database commit.',
}

export default async function StagingDashboardPage() {
  return <StagingDashboardClient />
}
