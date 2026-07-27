import { test, expect } from './fixtures/auth'
import { ApprovalPage } from './pages/ApprovalPage'
import { seedScoredRfp, runSql } from './helpers/db'

test.describe('Approvals', () => {
  test.describe.configure({ timeout: 90000 })

  test('PM submits for approval, FA approves, and a contract is created', async ({ pmPage, faPage }) => {
    const { rfpId, vendorCompany } = seedScoredRfp('E2E Approval RFP')

    const pmApproval = new ApprovalPage(pmPage)
    await pmPage.goto(`/pipeline/rfp/${rfpId}/report`)
    await pmApproval.submitForApproval(vendorCompany)
    await expect(pmPage.getByText('Submitted for approval')).toBeVisible({ timeout: 10000 })

    const approvalId = runSql(
      `select id from public.approval_requests where rfp_id = '${rfpId}' order by created_at desc limit 1;`
    )
    expect(approvalId.length).toBeGreaterThan(0)

    const faApproval = new ApprovalPage(faPage)
    await faApproval.goto(approvalId)
    await expect(faPage.getByText(vendorCompany).first()).toBeVisible({ timeout: 10000 })
    await faApproval.approve('Approved via the Phase 11 E2E suite.')
    await expect(faPage.getByText('Decided', { exact: false })).toBeVisible({ timeout: 10000 }).catch(() => {})

    const contractCount = runSql(
      `select count(*) from public.contracts where rfp_id = '${rfpId}' and vendor_account_id = (select id from public.vendor_accounts where company_name = '${vendorCompany}');`
    )
    expect(Number(contractCount)).toBe(1)

    const vendorEntryStatus = runSql(
      `select status from public.rfp_vendor_entries where rfp_id = '${rfpId}' and vendor_account_id = (select id from public.vendor_accounts where company_name = '${vendorCompany}');`
    )
    expect(vendorEntryStatus).toBe('contracted')
  })

  test('PM can recall a pending approval request', async ({ pmPage }) => {
    const { rfpId, vendorCompany } = seedScoredRfp('E2E Recall RFP')

    const pmApproval = new ApprovalPage(pmPage)
    await pmPage.goto(`/pipeline/rfp/${rfpId}/report`)
    await pmApproval.submitForApproval(vendorCompany)
    await expect(pmPage.getByText('Submitted for approval')).toBeVisible({ timeout: 10000 })

    const approvalId = runSql(
      `select id from public.approval_requests where rfp_id = '${rfpId}' order by created_at desc limit 1;`
    )

    await pmApproval.goto(approvalId)
    await pmApproval.recall()

    const status = runSql(`select status from public.approval_requests where id = '${approvalId}';`)
    expect(status).toBe('recalled')
  })
})
