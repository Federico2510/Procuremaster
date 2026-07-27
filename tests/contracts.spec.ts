import { test, expect } from './fixtures/auth'
import { ContractPage } from './pages/ContractPage'
import { seedContract } from './helpers/db'

test.describe('Contracts', () => {
  test('contract is visible in the list and editing alert_days and terminating both work', async ({ pmPage }) => {
    const { title } = seedContract('E2E Contract')
    const contracts = new ContractPage(pmPage)

    await contracts.gotoList()
    await expect(contracts.contractRow(title)).toBeVisible({ timeout: 10000 })

    await contracts.openContract(title)
    await contracts.setAlertDays(45)

    await contracts.terminate('No longer needed — E2E test.')
    await expect(pmPage.getByText('Termination reason')).toBeVisible({ timeout: 10000 })
    await expect(pmPage.getByText('Terminated', { exact: true })).toBeVisible()
  })

  test('initiate renewal creates a pre-filled RFP', async ({ pmPage }) => {
    const { title } = seedContract('E2E Renewal Contract')
    const contracts = new ContractPage(pmPage)

    await contracts.gotoList()
    await contracts.openContract(title)
    await contracts.initiateRenewal()

    await expect(pmPage.getByText('Renewal', { exact: false })).toBeVisible({ timeout: 10000 })
  })

  test('contract status filter tabs narrow the list', async ({ pmPage }) => {
    const { title } = seedContract('E2E Filter Contract')
    const contracts = new ContractPage(pmPage)

    await contracts.gotoList()
    await contracts.filterByStatus('Active')
    await expect(contracts.contractRow(title)).toBeVisible({ timeout: 10000 })

    await contracts.filterByStatus('Terminated')
    await expect(contracts.contractRow(title)).not.toBeVisible()
  })
})
