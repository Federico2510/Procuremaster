import { PmDashboard } from '../../src/components/dashboard/pm-dashboard'
import { DhDashboard } from '../../src/components/dashboard/dh-dashboard'
import { FaDashboard } from '../../src/components/dashboard/fa-dashboard'
import { useAuth } from '../../src/lib/auth/auth-provider'

export default function DashboardScreen() {
  const { appMetadata } = useAuth()

  if (appMetadata.role === 'department_head') {
    return <DhDashboard />
  }

  if (appMetadata.role === 'finance_approver') {
    return <FaDashboard />
  }

  return <PmDashboard />
}
