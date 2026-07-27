import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import type { Database } from '@/types/database'

type ContractStatus = Database['public']['Enums']['contract_status']
const CONTRACT_STATUSES: ContractStatus[] = ['active', 'expiring_soon', 'expired', 'terminated']

export async function GET(request: Request) {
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

  if (appMetadata.role !== 'procurement_manager' && appMetadata.role !== 'finance_approver') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const statusParam = searchParams.get('status')
  const sortParam = searchParams.get('sort') ?? 'end_date'

  let query = supabase
    .from('contracts')
    .select('*, rfps(title), vendor_accounts(company_name)')
    .eq('is_deleted', false)

  if (statusParam && CONTRACT_STATUSES.includes(statusParam as ContractStatus)) {
    query = query.eq('status', statusParam as ContractStatus)
  }

  if (sortParam === 'value') {
    query = query.order('value', { ascending: false })
  } else if (sortParam === 'vendor') {
    query = query.order('vendor_account_id', { ascending: true })
  } else {
    query = query.order('end_date', { ascending: true })
  }

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message, code: 'fetch_failed' }, { status: 400 })
  }

  return NextResponse.json({ contracts: data }, { status: 200 })
}
