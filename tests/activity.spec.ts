import { test, expect } from './fixtures/auth'
import { PipelinePage } from './pages/PipelinePage'
import { RFPDetailPage } from './pages/RFPDetailPage'
import { ContractPage } from './pages/ContractPage'
import { seedContract } from './helpers/db'

test.describe('Activity log', () => {
  test('inviting a vendor logs an activity entry scoped to that RFP', async ({ pmPage }) => {
    const pipeline = new PipelinePage(pmPage)
    const detail = new RFPDetailPage(pmPage)

    const rfpTitle = `E2E Activity RFP ${Date.now()}`
    const vendorCompany = `E2E Activity Vendor ${Date.now()}`
    const vendorEmail = `e2e-activity-vendor-${Date.now()}@newvendor-demo.test`

    await pipeline.goto()
    await pipeline.createRfp({
      title: rfpTitle,
      description: 'Verifies per-RFP activity logging.',
      department: 'HR',
      submissionDeadline: '2027-06-30',
    })
    await pipeline.openRfp(rfpTitle)
    await detail.inviteVendor(vendorCompany, vendorEmail)

    await detail.openActivityTab()
    await expect(pmPage.getByText(`${vendorCompany} was invited to`, { exact: false })).toBeVisible({
      timeout: 10000,
    })

    // The global activity feed should show the same event.
    await pmPage.goto('/activity')
    await expect(pmPage.getByText(`${vendorCompany} was invited to`, { exact: false })).toBeVisible({
      timeout: 10000,
    })
  })

  test('terminating a contract logs an activity entry on the contract detail page', async ({ pmPage }) => {
    const { title } = seedContract('E2E Activity Contract')
    const contracts = new ContractPage(pmPage)

    await contracts.gotoList()
    await contracts.openContract(title)
    await contracts.terminate('Terminated to verify activity logging.')

    await expect(pmPage.getByText(`${title} was terminated`, { exact: false })).toBeVisible({ timeout: 10000 })
  })
})
