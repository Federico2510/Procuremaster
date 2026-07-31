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

  it('returns green at exactly the 24-hour boundary', () => {
    const exactlyBoundary = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    expect(slaColor(exactlyBoundary)).toBe('green')
  })

  it('returns amber at exactly the current moment', () => {
    const now = new Date(Date.now()).toISOString()
    expect(slaColor(now)).toBe('amber')
  })

  it('returns red one millisecond past the deadline', () => {
    const justPast = new Date(Date.now() - 1).toISOString()
    expect(slaColor(justPast)).toBe('red')
  })
})

describe('SLA_TEXT_CLASSES', () => {
  it('has a class for every slaColor result', () => {
    expect(SLA_TEXT_CLASSES.red).toBe('text-destructive font-medium')
    expect(SLA_TEXT_CLASSES.amber).toBe('text-amber-600 font-medium')
    expect(SLA_TEXT_CLASSES.green).toBe('text-foreground')
  })
})
