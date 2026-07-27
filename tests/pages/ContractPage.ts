import type { Page } from '@playwright/test'

export class ContractPage {
  constructor(private page: Page) {}

  async gotoList() {
    await this.page.goto('/contracts')
  }

  async filterByStatus(label: string) {
    await this.page.getByRole('button', { name: label, exact: true }).click()
  }

  contractRow(title: string) {
    return this.page.locator('tr', { hasText: title })
  }

  async openContract(title: string) {
    await this.contractRow(title).click()
    await this.page.waitForURL(/\/contracts\/.+/, { timeout: 10000 })
  }

  async setAlertDays(days: number) {
    await this.page.locator('button', { hasText: 'days' }).click()
    await this.page.fill('input[type=number]', String(days))
    await this.page.getByRole('button', { name: 'Save' }).click()
    await this.page.waitForSelector(`text=${days} days`, { timeout: 10000 })
  }

  async terminate(reason: string) {
    await this.page.getByRole('button', { name: 'Terminate', exact: true }).click()
    await this.page.fill('textarea', reason)
    await this.page.locator('[role="alertdialog"]').getByRole('button', { name: 'Terminate', exact: true }).click()
  }

  async initiateRenewal() {
    await this.page.getByRole('button', { name: 'Initiate Renewal' }).click()
    await this.page.waitForURL(/\/pipeline\/rfp\//, { timeout: 10000 })
  }
}
