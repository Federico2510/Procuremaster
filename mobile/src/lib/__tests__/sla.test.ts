import { slaColor, SLA_TEXT_CLASSES } from '../sla'

describe('slaColor', () => {
  it('returns red when the due date is in the past', () => {
    const past = new Date(Date.now() - 60_000).toISOString()
    expect(slaColor(past)).toBe('red')
  })

  it('returns amber when due within the next 24 hours', () => {
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    expect(slaColor(soon)).toBe('amber')
  })

  it('returns green when due more than 24 hours out', () => {
    const later = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
    expect(slaColor(later)).toBe('green')
  })
})

describe('SLA_TEXT_CLASSES', () => {
  it('has a class for every slaColor result', () => {
    expect(SLA_TEXT_CLASSES.red).toBeTruthy()
    expect(SLA_TEXT_CLASSES.amber).toBeTruthy()
    expect(SLA_TEXT_CLASSES.green).toBeTruthy()
  })
})
