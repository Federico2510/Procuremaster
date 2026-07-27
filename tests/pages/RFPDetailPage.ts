import type { Page } from '@playwright/test'

export class RFPDetailPage {
  constructor(private page: Page) {}

  async inviteVendor(companyName: string, email: string) {
    await this.page.getByRole('button', { name: 'Invite Vendor' }).first().click()
    await this.page.fill('#companyName', companyName)
    await this.page.fill('#email', email)
    await this.page.getByRole('button', { name: 'Send Invite' }).click()
    await this.page.waitForSelector(`text=${companyName}`, { timeout: 10000 })
  }

  vendorRow(companyName: string) {
    return this.page.locator('tr', { hasText: companyName })
  }

  async openVendor(companyName: string) {
    await this.vendorRow(companyName).click()
    await this.page.waitForURL(/\/pipeline\/rfp\/.+\/vendor\/.+/, { timeout: 10000 })
  }

  async openActivityTab() {
    await this.page.getByRole('tab', { name: 'Activity' }).click()
  }

  async openReport() {
    await this.page.getByRole('link', { name: 'View Report' }).click()
    await this.page.waitForURL(/\/report$/, { timeout: 10000 })
  }
}
