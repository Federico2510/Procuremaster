import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { test, expect } from './fixtures/auth'
import { PipelinePage } from './pages/PipelinePage'
import { RFPDetailPage } from './pages/RFPDetailPage'
import { VendorPortalPage } from './pages/VendorPortalPage'

// This spec exercises the real Gemini pipeline (extraction, criteria
// suggestion, scoring, compliance) — each run costs ~4 free-tier API calls
// against a ~20/day quota, so it is intentionally the one spec in this suite
// that is not safe to re-run repeatedly without watching quota usage.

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

test.describe('AI processing pipeline', () => {
  test.setTimeout(120000)

  test('extraction, criteria suggestion, and scoring complete end to end', async ({ pmPage, browser }) => {
    const pipeline = new PipelinePage(pmPage)
    const detail = new RFPDetailPage(pmPage)

    const rfpTitle = `E2E AI Pipeline RFP ${Date.now()}`
    const vendorCompany = `E2E AI Vendor ${Date.now()}`
    const vendorEmail = `e2e-ai-vendor-${Date.now()}@newvendor-demo.test`

    await pipeline.goto()
    await pipeline.createRfp({
      title: rfpTitle,
      description: 'Verifies the Gemini extraction, criteria suggestion, and scoring pipeline.',
      department: 'Finance',
      submissionDeadline: '2027-06-30',
    })
    await pipeline.openRfp(rfpTitle)
    await detail.inviteVendor(vendorCompany, vendorEmail)

    const token = fetchInviteToken(vendorEmail)

    const vendorContext = await browser.newContext()
    const vendorPage = await vendorContext.newPage()
    const vendorPortal = new VendorPortalPage(vendorPage)
    await vendorPortal.gotoInvite(token)
    await vendorPage.waitForSelector('text=has invited you', { timeout: 10000 })
    await vendorPortal.acceptInvite({
      fullName: 'AI Pipeline Vendor Contact',
      companyName: vendorCompany,
      password: 'VendorPass123!',
    })
    await vendorPage.waitForSelector('text=Browse files', { timeout: 10000 })
    await vendorPortal.uploadDocument(path.join(__dirname, 'fixtures', 'test-contract.pdf'))
    await vendorPage.waitForSelector('text=test-contract.pdf', { timeout: 10000 })
    await vendorPortal.submitProposal()
    await vendorContext.close()

    await pmPage.reload()
    await detail.openVendor(vendorCompany)

    // Extraction runs fire-and-forget right after upload — poll the
    // Documents tab (default) until it flips from queued/processing to
    // extracted, then confirm the AI-extracted panel is present.
    await expect(async () => {
      await pmPage.reload()
      await expect(pmPage.getByText('extracted', { exact: true })).toBeVisible()
    }).toPass({ timeout: 60000, intervals: [3000] })

    await pmPage.getByText('AI Extracted').click()
    await expect(pmPage.getByText('Vendor Name')).toBeVisible()

    // Back on the RFP page: Start Evaluation opens the criteria modal, which
    // triggers the suggest-criteria Gemini call automatically on open.
    await pmPage.goto(pmPage.url().replace(/\/vendor\/.+$/, ''))
    await pmPage.getByRole('button', { name: 'Start Evaluation' }).click()
    await pmPage.waitForSelector('text=Set Up Evaluation', { timeout: 10000 })
    await expect(pmPage.getByText('Analysing vendor submissions')).toBeHidden({ timeout: 30000 })

    const criterionInputs = pmPage.locator('input[type=number]')
    const count = await criterionInputs.count()
    expect(count).toBeGreaterThan(0)

    // Trust the AI-suggested weights (the prompt requires them to sum to
    // 100) but self-correct if they don't, so the test doesn't flake on
    // model variance.
    let total = 0
    for (let i = 0; i < count; i++) {
      total += Number(await criterionInputs.nth(i).inputValue())
    }
    if (Math.abs(total - 100) > 0.01 && count > 0) {
      const last = criterionInputs.last()
      const current = Number(await last.inputValue())
      await last.fill(String(current + (100 - total)))
    }

    await pmPage.getByRole('button', { name: 'Confirm and Start Scoring' }).click()
    await expect(pmPage.getByText('Vendors scored successfully')).toBeVisible({ timeout: 60000 })

    // Confirm the score actually landed on the vendor's Scores tab.
    await detail.openVendor(vendorCompany)
    await pmPage.getByRole('tab', { name: 'Scores' }).click()
    await expect(pmPage.getByText('/10').first()).toBeVisible({ timeout: 10000 })
  })
})
