import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { getReportData, ReportDataError } from '@/lib/reports/get-report-data'

export async function GET(_request: Request, { params }: { params: { rfpId: string } }) {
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

  if (appMetadata.user_type !== 'internal') {
    return NextResponse.json({ error: 'Forbidden', code: 'forbidden' }, { status: 403 })
  }

  try {
    const report = await getReportData(supabase, params.rfpId)
    return NextResponse.json(report, { status: 200 })
  } catch (err) {
    if (err instanceof ReportDataError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status })
    }
    return NextResponse.json({ error: 'Failed to load report', code: 'fetch_failed' }, { status: 400 })
  }
}
