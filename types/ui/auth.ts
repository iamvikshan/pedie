import type { User } from '@supabase/supabase-js'
import type { Database } from '../database'

export interface AuthContextValue {
  user: User | null
  profile: Database['public']['Tables']['profiles']['Row'] | null
  loading: boolean
  isAdmin: boolean
  signOut: () => Promise<void>
}

export interface SignInFormProps {
  onSuccess?: () => void
  onToggleForm?: () => void
}

export interface SignUpFormProps {
  onSuccess?: () => void
  onToggleForm?: () => void
}

export interface UserMenuProps {
  user: User
  profile: Database['public']['Tables']['profiles']['Row'] | null
  onSignOut: () => Promise<void>
}
