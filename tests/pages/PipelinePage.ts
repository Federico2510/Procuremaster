import type { Page } from '@playwright/test'

export type CreateRfpFields = {
  title: string
  description: string
  department: string
  submissionDeadline: string
}

export class PipelinePage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/pipeline')
  }

  async createRfp(fields: CreateRfpFields) {
    await this.page.getByRole('button', { name: 'New RFP' }).click()
    await this.page.fill('#title', fields.title)
    await this.page.fill('#description', fields.description)
    await this.page.selectOption('#department', fields.department)
    await this.page.fill('#submissionDeadline', fields.submissionDeadline)
    await this.page.getByRole('button', { name: 'Create RFP' }).click()
    await this.page.waitForSelector(`text=${fields.title}`, { timeout: 10000 })
  }

  async openRfp(title: string) {
    await this.page.click(`text=${title}`)
    await this.page.waitForURL(/\/pipeline\/rfp\//, { timeout: 10000 })
  }

  cardLocator(title: string) {
    return this.page.locator('[class*="cursor-pointer"]', { hasText: title }).first()
  }

  columnLocator(columnTitle: string) {
    // KanbanColumn's outer div is the only element on the board carrying this
    // exact background class, so this uniquely selects the column container
    // (rather than every ancestor div that happens to contain the title text).
    return this.page.locator('div.bg-muted\\/50', { hasText: columnTitle })
  }

  /**
   * dnd-kit's PointerSensor reacts to native pointer events, which Chromium
   * synthesizes from real mouse events — so a manual down/move-in-steps/up
   * sequence (rather than Playwright's HTML5 dragTo) is what actually
   * triggers a drag here.
   */
  async dragRfpCardToColumn(cardTitle: string, columnTitle: string) {
    const card = this.cardLocator(cardTitle)
    const column = this.columnLocator(columnTitle)

    const cardBox = await card.boundingBox()
    const columnBox = await column.boundingBox()
    if (!cardBox || !columnBox) throw new Error('Could not locate drag source or target')

    const startX = cardBox.x + cardBox.width / 2
    const startY = cardBox.y + cardBox.height / 2
    const endX = columnBox.x + columnBox.width / 2
    const endY = columnBox.y + Math.min(columnBox.height - 10, 80)

    await this.page.mouse.move(startX, startY)
    await this.page.mouse.down()
    const steps = 8
    for (let i = 1; i <= steps; i++) {
      await this.page.mouse.move(
        startX + ((endX - startX) * i) / steps,
        startY + ((endY - startY) * i) / steps,
        { steps: 2 }
      )
    }
    await this.page.mouse.up()
  }
}
