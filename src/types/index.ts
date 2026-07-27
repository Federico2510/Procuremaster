export * from './database'

import type { Database } from './database'

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T]

export type UserRole = Enums<'user_role'>

export type AppMetadata = {
  user_type: 'internal' | 'vendor'
  role: UserRole | 'vendor'
  org_id: string
}
