import { ProfileForm } from '@/components/account/ProfileForm'
import { getProfile, requireAuth } from '@lib/auth'

/**
 * @todo Add theme/appearance settings section.
 * Allow users to choose between light, dark, and system (default) themes
 * from their profile settings instead of the header toggle.
 * Ref: next-themes `useTheme()` — persist preference to `profiles.preferences` JSONB column.
 */
export default async function SettingsPage() {
  await requireAuth()
  const profile = await getProfile()

  return (
    <div className='space-y-6'>
      <h1 className='text-2xl font-bold text-ink'>Profile Settings</h1>

      <div className='rounded-lg border border-border bg-surface-variant p-6'>
        <ProfileForm
          initialData={{
            firstName: profile?.first_name || '',
            lastName: profile?.last_name || '',
            phone: profile?.phone || '',
            address: (profile?.address as {
              street?: string
              city?: string
              county?: string
              postal_code?: string
              country?: string
            }) || {
              street: '',
              city: '',
              county: '',
              postal_code: '',
              country: 'Kenya',
            },
          }}
        />
      </div>
    </div>
  )
}
