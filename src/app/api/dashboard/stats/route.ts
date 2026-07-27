import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'

function startOfMonthIso() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

export async function GET() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated', code: 'unauthenticated' }, { status: 401 })
  }

  const {
    data: { session },
  } = await supabase.auth.getSession()
  const appMetadata = session ? decodeAppMetadata(session.access_token) : {}
  const monthStart = startOfMonthIso()

  if (appMetadata.role === 'department_head') {
    const [openRequirements, myRequirements, closedThisMonth] = await Promise.all([
      supabase
        .from('requirements')
        .select('id', { count: 'exact', head: true })
        .eq('raised_by', user.id)
        .eq('is_deleted', false)
        .not('status', 'in', '(closed)'),
      supabase
        .from('requirements')
        .select('id, linked_rfp_id')
        .eq('raised_by', user.id)
        .eq('is_deleted', false)
        .not('linked_rfp_id', 'is', null),
      supabase
        .from('requirements')
        .select('id', { count: 'exact', head: true })
        .eq('raised_by', user.id)
        .eq('status', 'closed')
        .gte('updated_at', monthStart),
    ])

    const linkedRfpIds = (myRequirements.data ?? []).map((r) => r.linked_rfp_id).filter((id): id is string => !!id)
    let awaitingReview = 0
    if (linkedRfpIds.length > 0) {
      const { count } = await supabase
        .from('evaluations')
        .select('id', { count: 'exact', head: true })
        .in('rfp_id', linkedRfpIds)
        .eq('status', 'report_generated')
      awaitingReview = count ?? 0
    }

    return NextResponse.json(
      {
        role: 'department_head',
        openRequirements: openRequirements.count ?? 0,
        awaitingReview,
        completedThisMonth: closedThisMonth.count ?? 0,
      },
      { status: 200 }
    )
  }

  if (appMetadata.role === 'finance_approver') {
    const [pending, approvedThisMonth, rejectedThisMonth, decidedThisMonth] = await Promise.all([
      supabase
        .from('approval_requests')
        .select('id', { count: 'exact', head: true })
        .eq('submitted_to', user.id)
        .eq('status', 'pending'),
      supabase
        .from('approval_requests')
        .select('id', { count: 'exact', head: true })
        .eq('submitted_to', user.id)
        .eq('status', 'approved')
        .gte('decided_at', monthStart),
      supabase
        .from('approval_requests')
        .select('id', { count: 'exact', head: true })
        .eq('submitted_to', user.id)
        .eq('status', 'rejected')
        .gte('decided_at', monthStart),
      supabase
        .from('approval_requests')
        .select('created_at, decided_at')
        .eq('submitted_to', user.id)
        .not('decided_at', 'is', null)
        .gte('decided_at', monthStart),
    ])

    const decisions = decidedThisMonth.data ?? []
    const avgDecisionHours =
      decisions.length > 0
        ? decisions.reduce((sum, d) => {
            const diffMs = new Date(d.decided_at!).getTime() - new Date(d.created_at).getTime()
            return sum + diffMs / (1000 * 60 * 60)
          }, 0) / decisions.length
        : null

    return NextResponse.json(
      {
        role: 'finance_approver',
        pendingApprovals: pending.count ?? 0,
        approvedThisMonth: approvedThisMonth.count ?? 0,
        rejectedThisMonth: rejectedThisMonth.count ?? 0,
        avgDecisionHours,
      },
      { status: 200 }
    )
  }

  const [activeRfps, vendorsUnderEvaluation, pendingApprovals, contractsExpiringSoon] = await Promise.all([
    supabase
      .from('rfps')
      .select('id', { count: 'exact', head: true })
      .eq('is_deleted', false)
      .not('status', 'in', '(contracted,archived)'),
    supabase
      .from('rfp_vendor_entries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'under_review'),
    supabase
      .from('approval_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('contracts')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'expiring_soon')
      .eq('is_deleted', false),
  ])

  return NextResponse.json(
    {
      role: 'procurement_manager',
      activeRfps: activeRfps.count ?? 0,
      vendorsUnderEvaluation: vendorsUnderEvaluation.count ?? 0,
      pendingApprovals: pendingApprovals.count ?? 0,
      contractsExpiringSoon: contractsExpiringSoon.count ?? 0,
    },
    { status: 200 }
  )
}
