import type { User } from '@supabase/supabase-js'
import type { Database } from '../database'

export type AuthContextValue = {
  user: User | null
  profile: Database['public']['Tables']['profiles']['Row'] | null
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
  profile: Database['public']['Tables']['profiles']['Row'] | null
  onSignOut: () => Promise<void>
}
