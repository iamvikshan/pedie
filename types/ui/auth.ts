import { z } from "zod"
import type { User } from "@supabase/supabase-js"
import { publicProfilesRowSchema } from "@schemas/supazod"

export type AuthContextValue = {
  user: User | null
  profile: z.infer<typeof publicProfilesRowSchema> | null
  loading: boolean
  isAdmin: boolean
  signOut: () => Promise<void>
}

export type SignInFormProps = {
  onSuccess?: () => void
  onToggleForm?: () => void
}

export type SignUpFormProps = {
  onSuccess?: () => void
  onToggleForm?: () => void
}

export type UserMenuProps = {
  user: User
  profile: z.infer<typeof publicProfilesRowSchema> | null
  onSignOut: () => Promise<void>
}
