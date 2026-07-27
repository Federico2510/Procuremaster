import { test, expect, ACCOUNTS } from './fixtures/auth'
import { LoginPage } from './pages/LoginPage'

test.describe('Authentication', () => {
  test('login redirects to the dashboard', async ({ page }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await loginPage.login(ACCOUNTS.pm.email, ACCOUNTS.pm.password)
    await page.waitForURL(/\/dashboard/, { timeout: 15000 })
    await expect(page.getByText('Active RFPs')).toBeVisible()
  })

  test('invalid credentials show an inline error, not a redirect', async ({ page }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await loginPage.login(ACCOUNTS.pm.email, 'wrong-password')
    await expect(page.getByText('Invalid email or password')).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test('logout returns to the login page', async ({ pmPage }) => {
    const loginPage = new LoginPage(pmPage)
    await loginPage.logout()
    await pmPage.waitForURL(/\/login/, { timeout: 10000 })
  })

  test('password reset request shows a confirmation toast', async ({ page }) => {
    const loginPage = new LoginPage(page)
    await loginPage.goto()
    await page.getByText('Forgot password?').click()
    await page.fill('#reset-email', ACCOUNTS.pm.email)
    await page.getByRole('button', { name: 'Send Reset Link' }).click()
    await expect(page.getByText('If that email exists, a reset link has been sent.')).toBeVisible({
      timeout: 10000,
    })
  })

  test('an expired session redirects to login with a session-expired notice', async ({ pmPage }) => {
    // Clear the Supabase auth cookies to simulate an expired/invalidated
    // session, then hit a protected route directly.
    await pmPage.context().clearCookies()
    await pmPage.goto('/dashboard')
    await pmPage.waitForURL(/\/login/, { timeout: 10000 })
    await expect(pmPage.getByText('Your session has expired. Please sign in again.')).toBeVisible({
      timeout: 10000,
    })
  })

  test('a non-PM role is blocked from PM-only write actions at the API level', async ({ dhPage }) => {
    const status = await dhPage.evaluate(async () => {
      const res = await fetch('/api/rfps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Should be rejected',
          description: 'DH cannot create RFPs',
          department: 'IT',
          submissionDeadline: '2027-01-01',
        }),
      })
      return res.status
    })
    expect(status).toBe(403)
  })
})
