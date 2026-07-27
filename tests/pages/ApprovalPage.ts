import type { Page } from '@playwright/test'

export class ApprovalPage {
  constructor(private page: Page) {}

  /** Called from the Comparison Report page. */
  async submitForApproval(vendorCompanyLabelSubstring?: string) {
    await this.page.getByRole('button', { name: 'Submit for Approval' }).click()
    // <option> elements report as "hidden" under Playwright's visibility
    // heuristics (native dropdown rendering has no real box model) even once
    // populated, so wait for "attached" rather than the default "visible".
    await this.page.waitForSelector('#vendorSelect option', { timeout: 15000, state: 'attached' })
    if (vendorCompanyLabelSubstring) {
      // Option labels are "{company name} — {score}/10", so an exact-label
      // select needs the option's value looked up via a text substring match
      // first rather than passing the company name straight to selectOption.
      const value = await this.page
        .locator('#vendorSelect option', { hasText: vendorCompanyLabelSubstring })
        .first()
        .getAttribute('value')
      if (!value) throw new Error(`No vendor option found matching "${vendorCompanyLabelSubstring}"`)
      await this.page.selectOption('#vendorSelect', value)
    }
    await this.page
      .locator('[role="dialog"]')
      .getByRole('button', { name: 'Submit', exact: true })
      .click()
  }

  async goto(approvalId: string) {
    await this.page.goto(`/approvals/${approvalId}`)
  }

  async approve(comment: string) {
    await this.page.getByRole('button', { name: 'Approve', exact: true }).click()
    await this.page.fill('#comment', comment)
    await this.page.getByRole('button', { name: 'Confirm Approval' }).click()
    // onDecide awaits the mutation before toasting and closing the dialog —
    // waiting for the toast is what actually confirms the PATCH landed.
    await this.page.waitForSelector('text=Approval approved', { timeout: 10000 })
  }

  async reject(comment: string, reason: string) {
    await this.page.getByRole('button', { name: 'Reject', exact: true }).click()
    await this.page.selectOption('#rejectionReason', reason)
    await this.page.fill('#comment', comment)
    await this.page.getByRole('button', { name: 'Confirm Rejection' }).click()
    await this.page.waitForSelector('text=Approval rejected', { timeout: 10000 })
  }

  async recall() {
    await this.page.getByRole('button', { name: 'Recall', exact: true }).click()
    await this.page.locator('[role="alertdialog"]').getByRole('button', { name: 'Recall', exact: true }).click()
    // onRecall awaits the mutation, then navigates to /approvals on success —
    // waiting for that redirect is what actually confirms the PATCH landed.
    await this.page.waitForURL(/\/approvals$/, { timeout: 10000 })
  }
}
