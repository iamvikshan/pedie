import type { Profile } from '@app-types/user'

export function formatUserName(
  firstName?: string | null,
  lastName?: string | null,
  fallback = 'User'
): string {
  const stitched = [firstName, lastName].filter(Boolean).join(' ').trim()
  return stitched.length > 0 ? stitched : fallback
}

export function getUserSeed(profile?: Profile | null): string {
  return profile?.id || profile?.first_name || 'pedie'
}

export function formatMemberSince(createdAt?: string | null): string {
  if (!createdAt) return 'N/A'
  return new Date(createdAt).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'long',
  })
}
