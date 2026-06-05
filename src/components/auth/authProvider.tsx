'use client'

import { createClient } from '@lib/supabase/client'
import { formatUserName } from '@lib/utils/user'
import type { User } from '@supabase/supabase-js'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

interface AuthContextValue {
  user: User | null
  loading: boolean
  profile: {
    first_name: string | null
    last_name: string | null
    full_name: string | null
    avatar_url: string | null
    role: string | null
  } | null
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  profile: null,
})

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<AuthContextValue['profile']>(null)
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('Failed to fetch profile:', error.message)
        return
      }

      if (data) {
        const synthesizedFullName =
          formatUserName(data.first_name, data.last_name, '') || null

        setProfile({
          first_name: data.first_name,
          last_name: data.last_name,
          full_name: synthesizedFullName,
          avatar_url: data.avatar_url,
          role: data.role,
        })
      }
    } catch (err) {
      console.error('Profile fetch error:', err)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    const supabase = createClient()

    // Absolute failsafe: forcefully drop the loading state if network hangs
    const safetyTimeout = setTimeout(() => {
      if (mounted) setLoading(false)
    }, 2000)

    // 1. Explicitly fetch the session on mount to bypass the listener race condition
    const initializeAuth = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user && mounted) {
          setUser(user)
          await fetchProfile(user.id)
        }
      } catch (err) {
        console.error('Initial session fetch error:', err)
      } finally {
        if (mounted) {
          setLoading(false)
          clearTimeout(safetyTimeout)
        }
      }
    }

    initializeAuth()

    // 2. Listen ONLY for subsequent auth changes (logouts, token refreshes, etc.)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      // Ignore the initial broadcast since we handled it explicitly above
      if (event === 'INITIAL_SESSION') return

      const newUser = session?.user ?? null

      if (mounted) {
        setUser(newUser)
        if (newUser) {
          await fetchProfile(newUser.id)
        } else {
          setProfile(null)
        }
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
      clearTimeout(safetyTimeout)
    }
  }, [fetchProfile])

  return (
    <AuthContext.Provider value={{ user, loading, profile }}>
      {children}
    </AuthContext.Provider>
  )
}
