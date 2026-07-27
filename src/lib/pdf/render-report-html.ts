import type { ReportData } from '@/lib/queries/evaluation'

const KEY_TERM_FIELDS: { key: string; label: string }[] = [
  { key: 'pricing', label: 'Pricing' },
  { key: 'paymentTerms', label: 'Payment Terms' },
  { key: 'deliveryTimeline', label: 'Delivery Timeline' },
  { key: 'sla', label: 'SLA' },
  { key: 'warranty', label: 'Warranty' },
  { key: 'terminationConditions', label: 'Termination' },
  { key: 'dataPrivacy', label: 'Data Privacy' },
]

function scoreColor(score: number) {
  if (score >= 7) return '#22c55e'
  if (score >= 4) return '#fbbf24'
  return '#ef4444'
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderReportHtml(report: ReportData): string {
  const { rfp, evaluation, vendors } = report
  const totalFlags = vendors.reduce((sum, v) => sum + v.complianceFlags.total, 0)

  const scorecardRows = vendors
    .map((v) => {
      const score = Math.round(v.weightedScore * 10) / 10
      const pct = Math.max(0, Math.min(100, (score / 10) * 100))
      return `
        <div class="bar-row">
          <div class="bar-label">${escapeHtml(v.companyName)}</div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%;background:${scoreColor(score)}"></div>
          </div>
          <div class="bar-score">${score}/10</div>
        </div>`
    })
    .join('')

  const complianceRows = vendors
    .map(
      (v) => `
        <tr>
          <td>${escapeHtml(v.companyName)}</td>
          <td class="text-red">${v.complianceFlags.high}</td>
          <td class="text-amber">${v.complianceFlags.medium}</td>
          <td class="text-slate">${v.complianceFlags.low}</td>
          <td class="font-medium">${v.complianceFlags.total}</td>
        </tr>`
    )
    .join('')

  const keyTermsHeader = vendors.map((v) => `<th>${escapeHtml(v.companyName)}</th>`).join('')
  const keyTermsRows = KEY_TERM_FIELDS.map((field) => {
    const cells = vendors
      .map((v) => `<td>${escapeHtml(String(v.keyTerms[field.key] ?? '—'))}</td>`)
      .join('')
    return `<tr><td class="font-medium">${field.label}</td>${cells}</tr>`
  }).join('')

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 0; padding: 32px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 0 0 12px; }
  .subtitle { color: #64748b; font-size: 13px; margin: 0 0 24px; }
  .section { margin-bottom: 28px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 6px; }
  .ai-label { color: #7c3aed; font-size: 11px; font-weight: 600; margin: 2px 0 10px; }
  .recommendation { border-left: 3px solid #ede9fe; background: #faf9ff; }
  .bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .bar-label { width: 180px; font-size: 12px; }
  .bar-track { flex: 1; height: 18px; background: #f1f5f9; border-radius: 3px; overflow: hidden; }
  .bar-fill { height: 100%; }
  .bar-score { width: 48px; font-size: 12px; font-weight: 600; text-align: right; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; color: #64748b; font-weight: 500; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
  td { padding: 6px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  .text-red { color: #dc2626; } .text-amber { color: #d97706; } .text-slate { color: #64748b; }
  .font-medium { font-weight: 600; }
  .flags-total { font-size: 20px; font-weight: 700; margin-top: 8px; }
</style>
</head>
<body>
  <h1>Vendor Comparison Report</h1>
  <p class="subtitle">${escapeHtml(rfp.title)}</p>

  ${
    evaluation.report_executive_summary
      ? `<div class="section">
          <h2>Executive Summary</h2>
          <p class="ai-label">Advisory — AI generated</p>
          <p>${escapeHtml(evaluation.report_executive_summary)}</p>
        </div>`
      : ''
  }

  ${
    evaluation.report_recommendation
      ? `<div class="section recommendation">
          <p class="ai-label">AI Recommendation — Advisory Only</p>
          <p>${escapeHtml(evaluation.report_recommendation)}</p>
        </div>`
      : ''
  }

  <div class="section">
    <h2>Vendor Scorecard</h2>
    ${scorecardRows}
  </div>

  <div class="section">
    <h2>Compliance Risk Summary</h2>
    <table>
      <thead><tr><th>Vendor</th><th>High</th><th>Medium</th><th>Low</th><th>Total</th></tr></thead>
      <tbody>${complianceRows}</tbody>
    </table>
    <p class="flags-total">${totalFlags} total flags</p>
  </div>

  <div class="section">
    <h2>Key Terms Comparison</h2>
    <table>
      <thead><tr><th>Term</th>${keyTermsHeader}</tr></thead>
      <tbody>${keyTermsRows}</tbody>
    </table>
  </div>
</body>
</html>`
}
