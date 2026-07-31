export function slaColor(slaDueAt: string): 'red' | 'amber' | 'green' {
  const dueMs = new Date(slaDueAt).getTime() - Date.now()
  if (dueMs < 0) return 'red'
  if (dueMs < 24 * 60 * 60 * 1000) return 'amber'
  return 'green'
}

export const SLA_TEXT_CLASSES: Record<ReturnType<typeof slaColor>, string> = {
  red: 'text-destructive font-medium',
  amber: 'text-amber-600 font-medium',
  green: 'text-foreground',
}
