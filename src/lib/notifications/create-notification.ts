import { createAdminClient } from '@/lib/supabase/admin'
import type { Database } from '@/types/database'

type NotificationType = Database['public']['Enums']['notification_type']

// Notifications RLS only allows a row where recipient_id = auth.uid(), so any
// server action that notifies a DIFFERENT user (PM notifying an FA, FA
// notifying a PM, etc.) must go through the admin client to bypass that
// per-recipient restriction deliberately.
export async function createNotification(params: {
  orgId: string
  recipientId: string
  type: NotificationType
  title: string
  body: string
  entityType?: string
  entityId?: string
}) {
  const admin = createAdminClient()
  await admin.from('notifications').insert({
    org_id: params.orgId,
    recipient_id: params.recipientId,
    type: params.type,
    title: params.title,
    body: params.body,
    entity_type: params.entityType ?? null,
    entity_id: params.entityId ?? null,
  })
}
