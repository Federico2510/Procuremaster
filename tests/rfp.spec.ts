import { test, expect } from './fixtures/auth'
import { PipelinePage } from './pages/PipelinePage'
import { RFPDetailPage } from './pages/RFPDetailPage'

test.describe('RFP lifecycle', () => {
  test('PM creates an RFP, invites a vendor, and the vendor shows an Invited status', async ({ pmPage }) => {
    const pipeline = new PipelinePage(pmPage)
    const detail = new RFPDetailPage(pmPage)

    const rfpTitle = `E2E RFP ${Date.now()}`
    const vendorCompany = `E2E Vendor ${Date.now()}`
    const vendorEmail = `e2e-vendor-${Date.now()}@newvendor-demo.test`

    await pipeline.goto()
    await pipeline.createRfp({
      title: rfpTitle,
      description: 'Created by the Phase 11 E2E suite.',
      department: 'IT',
      submissionDeadline: '2027-06-30',
    })

    await pipeline.openRfp(rfpTitle)
    await detail.inviteVendor(vendorCompany, vendorEmail)

    await expect(detail.vendorRow(vendorCompany)).toContainText('Invited')
  })

  test('dragging an RFP card to another column updates its status', async ({ pmPage }) => {
    const pipeline = new PipelinePage(pmPage)
    const rfpTitle = `E2E Drag RFP ${Date.now()}`

    await pipeline.goto()
    await pipeline.createRfp({
      title: rfpTitle,
      description: 'Created to verify kanban drag-and-drop status updates.',
      department: 'Engineering',
      submissionDeadline: '2027-06-30',
    })

    await pipeline.dragRfpCardToColumn(rfpTitle, 'Vendors Invited')
    await expect(pipeline.columnLocator('Vendors Invited')).toContainText(rfpTitle, { timeout: 10000 })
  })
})
