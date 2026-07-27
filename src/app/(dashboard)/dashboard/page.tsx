import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { PmDashboard } from '@/components/dashboard/pm-dashboard'
import { DhDashboard } from '@/components/dashboard/dh-dashboard'
import { FaDashboard } from '@/components/dashboard/fa-dashboard'

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const role = session ? decodeAppMetadata(session.access_token).role : undefined

  if (role === 'department_head') {
    return <DhDashboard />
  }

  if (role === 'finance_approver') {
    return <FaDashboard />
  }

  return <PmDashboard />
}
