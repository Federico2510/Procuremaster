import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { test, expect } from './fixtures/auth'
import { PipelinePage } from './pages/PipelinePage'
import { RFPDetailPage } from './pages/RFPDetailPage'
import { VendorPortalPage } from './pages/VendorPortalPage'

function fetchInviteToken(vendorEmail: string): string {
  const sql = `select token from public.vendor_invites where vendor_account_id = (select id from public.vendor_accounts where email = $$${vendorEmail}$$) order by created_at desc limit 1;`
  return execFileSync('docker', [
    'exec',
    '-i',
    'supabase_db_AI_Procurement_Platform',
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-t',
    '-A',
    '-c',
    sql,
  ])
    .toString()
    .trim()
}

test.describe('Vendor portal', () => {
  test.describe.configure({ timeout: 60000 })

  test('vendor accepts an invite, uploads a document, submits, and the PM sees the submitted status', async ({
    pmPage,
    browser,
  }) => {
    const pipeline = new PipelinePage(pmPage)
    const detail = new RFPDetailPage(pmPage)

    const rfpTitle = `E2E Vendor Portal RFP ${Date.now()}`
    const vendorCompany = `E2E Portal Vendor ${Date.now()}`
    const vendorEmail = `e2e-portal-vendor-${Date.now()}@newvendor-demo.test`

    await pipeline.goto()
    await pipeline.createRfp({
      title: rfpTitle,
      description: 'Created by the vendor-portal E2E spec.',
      department: 'Operations',
      submissionDeadline: '2027-06-30',
    })
    await pipeline.openRfp(rfpTitle)
    await detail.inviteVendor(vendorCompany, vendorEmail)

    const token = fetchInviteToken(vendorEmail)
    expect(token.length).toBeGreaterThan(0)

    // Vendor operates in its own browser context — a genuinely separate,
    // unauthenticated session, not the PM's.
    const vendorContext = await browser.newContext()
    const vendorPage = await vendorContext.newPage()
    const vendorPortal = new VendorPortalPage(vendorPage)

    await vendorPortal.gotoInvite(token)
    await vendorPage.waitForSelector('text=has invited you', { timeout: 10000 })
    await vendorPortal.acceptInvite({
      fullName: 'E2E Vendor Contact',
      companyName: vendorCompany,
      password: 'VendorPass123!',
    })

    await vendorPage.waitForSelector('text=Browse files', { timeout: 10000 })
    await vendorPortal.uploadDocument(path.join(__dirname, 'fixtures', 'test-contract.pdf'))
    await vendorPage.waitForSelector('text=test-contract.pdf', { timeout: 10000 })
    await vendorPortal.submitProposal()
    await vendorPage.waitForSelector('text=Proposal Submitted', { timeout: 10000 }).catch(() => {})

    await vendorContext.close()

    // Back on the PM's side, the vendor's status should now read Submitted.
    await pmPage.reload()
    await expect(detail.vendorRow(vendorCompany)).toContainText('Submitted', { timeout: 15000 })
  })
})
