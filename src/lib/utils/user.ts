import type { PublicProfilesRow } from "@app-types/supazod"

export function formatUserName(
  firstName?: string | null,
  lastName?: string | null,
  fallback = "User",
): string {
  const stitched = [firstName, lastName].filter(Boolean).join(" ").trim()
  return stitched.length > 0 ? stitched : fallback
}

export function getUserSeed(profile?: PublicProfilesRow | null): string {
  return profile?.id ?? profile?.first_name ?? "pedie"
}

export function formatMemberSince(createdAt?: string | null): string {
  if (!createdAt) return "N/A"
  return new Date(createdAt).toLocaleDateString("en-KE", {
    year: "numeric",
    month: "long",
  })
}
