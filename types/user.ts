import type { Database } from './database'
import { z } from 'zod'
import { addressSchema } from './schemas'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type UserRole = Enums['user_role']

export type Profile = Tables['profiles']['Row']

export type Address = z.infer<typeof addressSchema>
