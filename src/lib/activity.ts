import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/types/database'

type ActivityEntity = Database['public']['Enums']['activity_entity']

// activity_log has no client-write RLS policy (append-only, service-role
// insert only per Backend Schema 2.17), so this always goes through the
// admin client regardless of which user's action triggered it.
export async function logActivity(params: {
  orgId: string
  actorId: string | null
  actorType: 'profile' | 'vendor' | 'system'
  entityType: ActivityEntity
  entityId: string
  action: string
  description: string
  beforeState?: unknown
  afterState?: unknown
  metadata?: unknown
}) {
  const admin = createAdminClient()
  await admin.from('activity_log').insert({
    org_id: params.orgId,
    actor_id: params.actorId,
    actor_type: params.actorType,
    entity_type: params.entityType,
    entity_id: params.entityId,
    action: params.action,
    description: params.description,
    before_state: (params.beforeState as never) ?? null,
    after_state: (params.afterState as never) ?? null,
    metadata: (params.metadata as never) ?? null,
  })
}
