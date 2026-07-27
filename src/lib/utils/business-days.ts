// Adds N business days (Mon–Fri) to a date, skipping weekends entirely —
// used for approval SLA deadlines (submitted_at + 3 business days).
export function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from)
  let remaining = days
  while (remaining > 0) {
    result.setDate(result.getDate() + 1)
    const dayOfWeek = result.getDay()
    if (dayOfWeek !== 0 && dayOfWeek !== 6) remaining -= 1
  }
  return result
}
