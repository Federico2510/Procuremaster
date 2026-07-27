import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { getReportData, ReportDataError } from '@/lib/reports/get-report-data'
import { renderReportHtml } from '@/lib/pdf/render-report-html'
import { launchBrowser } from '@/lib/pdf/get-browser'

export async function POST(_request: Request, { params }: { params: { rfpId: string } }) {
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

  let report
  try {
    report = await getReportData(supabase, params.rfpId)
  } catch (err) {
    if (err instanceof ReportDataError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status })
    }
    return NextResponse.json({ error: 'Failed to load report', code: 'fetch_failed' }, { status: 400 })
  }

  const html = renderReportHtml(report)

  let browser
  try {
    browser = await launchBrowser()
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'networkidle0' })
    const pdfBuffer = await page.pdf({
      format: 'a4',
      printBackground: true,
      margin: { top: '20px', bottom: '20px', left: '20px', right: '20px' },
    })

    return new NextResponse(Buffer.from(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${report.rfp.title.replace(/[^a-z0-9]+/gi, '-')}-report.pdf"`,
      },
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PDF generation failed', code: 'pdf_error' },
      { status: 500 }
    )
  } finally {
    await browser?.close()
  }
}
