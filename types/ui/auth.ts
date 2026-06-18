import type { User } from "@supabase/supabase-js"
import type { Profile } from "../crm"

export type AuthContextValue = {
  user: User | null
  profile: Profile | null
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
  profile: Profile | null
  onSignOut: () => Promise<void>
}
