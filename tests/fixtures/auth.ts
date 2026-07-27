import { test as base, type Page } from '@playwright/test'
import { LoginPage } from '../pages/LoginPage'

export const ACCOUNTS = {
  pm: { email: 'pm@acme-demo.test', password: 'Password123!' },
  departmentHead: { email: 'dept-head@acme-demo.test', password: 'Password123!' },
  financeApprover: { email: 'finance@acme-demo.test', password: 'Password123!' },
}

type AuthFixtures = {
  pmPage: Page
  dhPage: Page
  faPage: Page
}

async function loginAs(page: Page, email: string, password: string) {
  const loginPage = new LoginPage(page)
  await loginPage.goto()
  await loginPage.login(email, password)
  await page.waitForURL(/\/dashboard/, { timeout: 15000 })
}

// Each role gets its own browser context (not the shared `page` fixture) —
// a test that needs two roles at once (e.g. PM submits, FA decides) would
// otherwise have both logins fight over one page: the second login()
// navigates an already-authenticated session to /login, which the app's own
// middleware immediately bounces back to /dashboard before the form ever
// renders, hanging the fixture on a #email locator that never appears.
export const test = base.extend<AuthFixtures>({
  pmPage: async ({ browser }, use) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAs(page, ACCOUNTS.pm.email, ACCOUNTS.pm.password)
    await use(page)
    await context.close()
  },
  dhPage: async ({ browser }, use) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAs(page, ACCOUNTS.departmentHead.email, ACCOUNTS.departmentHead.password)
    await use(page)
    await context.close()
  },
  faPage: async ({ browser }, use) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAs(page, ACCOUNTS.financeApprover.email, ACCOUNTS.financeApprover.password)
    await use(page)
    await context.close()
  },
})

export { expect } from '@playwright/test'
