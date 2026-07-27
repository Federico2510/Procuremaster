import type { Page } from '@playwright/test'

export class VendorPortalPage {
  constructor(private page: Page) {}

  async gotoInvite(token: string) {
    await this.page.goto(`/vendor/invite/${token}`)
  }

  async acceptInvite(fields: { fullName: string; companyName: string; password: string }) {
    await this.page.fill('#fullName', fields.fullName)
    await this.page.fill('#companyName', fields.companyName)
    await this.page.fill('#password', fields.password)
    await this.page.fill('#confirmPassword', fields.password)
    // The submission row is created async right after the RFP page mounts;
    // uploading before it resolves gets rejected client-side with a "still
    // preparing your submission" toast, so wait for that POST to complete
    // rather than relying on a generic network-idle heuristic.
    const submissionCreated = this.page.waitForResponse(
      (r) => r.url().includes('/api/submissions') && r.request().method() === 'POST',
      { timeout: 15000 }
    )
    await this.page.getByRole('button', { name: 'Accept Invite' }).click()
    await this.page.waitForURL(/\/vendor\/rfp\//, { timeout: 10000 })
    await submissionCreated
  }

  async uploadDocument(filePath: string) {
    await this.page.setInputFiles('input[type=file]', filePath)
  }

  async submitProposal() {
    await this.page.getByRole('button', { name: 'Submit Proposal' }).click()
    // Scoped to the alertdialog — both the trigger and the confirm action are
    // labelled "Submit"/"Submit Proposal" and are simultaneously in the DOM.
    await this.page.locator('[role="alertdialog"]').getByRole('button', { name: 'Submit', exact: true }).click()
  }

  async goHome() {
    await this.page.goto('/vendor')
  }

  rfpRow(rfpTitle: string) {
    return this.page.locator('tr', { hasText: rfpTitle })
  }
}
