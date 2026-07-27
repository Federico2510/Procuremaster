'use client'

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts'
import { Sparkles } from 'lucide-react'
import type { ReportData, ReportVendor } from '@/lib/queries/evaluation'

const SCORE_COLORS = { high: '#22c55e', mid: '#fbbf24', low: '#ef4444' }
const SEVERITY_COLORS = { high: '#f87171', medium: '#fbbf24', low: '#cbd5e1' }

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
  if (score >= 7) return SCORE_COLORS.high
  if (score >= 4) return SCORE_COLORS.mid
  return SCORE_COLORS.low
}

type VendorAnalysisEntry = { vendorName: string; strengths: string; weaknesses: string; riskNotes: string }

function parseVendorAnalysis(raw: unknown): VendorAnalysisEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (entry): entry is VendorAnalysisEntry =>
      !!entry && typeof entry === 'object' && typeof (entry as VendorAnalysisEntry).vendorName === 'string'
  )
}

export function ReportContent({ report }: { report: ReportData }) {
  const { evaluation, vendors } = report
  const hasReport = evaluation.status === 'report_generated'
  const vendorAnalysis = parseVendorAnalysis(evaluation.report_vendor_analysis)
  const totalFlags = vendors.reduce((sum, v) => sum + v.complianceFlags.total, 0)
  const donutData = [
    { name: 'High Risk', value: vendors.reduce((s, v) => s + v.complianceFlags.high, 0), fill: SEVERITY_COLORS.high },
    {
      name: 'Medium Risk',
      value: vendors.reduce((s, v) => s + v.complianceFlags.medium, 0),
      fill: SEVERITY_COLORS.medium,
    },
    { name: 'Low Risk', value: vendors.reduce((s, v) => s + v.complianceFlags.low, 0), fill: SEVERITY_COLORS.low },
  ]
  const barData = vendors.map((v) => ({
    name: v.companyName,
    score: Math.round(v.weightedScore * 10) / 10,
  }))

  return (
    <>
      {hasReport && evaluation.report_executive_summary && (
        <section className="mb-8 rounded border border-border bg-card p-6">
          <div className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-violet-500" />
            <h2 className="font-heading text-lg text-foreground">Executive Summary</h2>
          </div>
          <p className="mt-0.5 text-xs text-violet-600">Advisory — AI generated</p>
          <p className="mt-3 text-sm text-foreground">{evaluation.report_executive_summary}</p>
        </section>
      )}

      {hasReport && evaluation.report_recommendation && (
        <section className="mb-8 rounded border-l-[3px] border-violet-100 bg-violet-50/50 p-6">
          <p className="text-xs font-medium text-violet-600">AI Recommendation — Advisory Only</p>
          <p className="mt-2 flex items-start gap-1.5 text-sm text-foreground">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet-500" />
            {evaluation.report_recommendation}
          </p>
        </section>
      )}

      {hasReport && vendorAnalysis.length > 0 && (
        <section className="mb-8 rounded border border-border bg-card p-6">
          <div className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-violet-500" />
            <h2 className="font-heading text-lg text-foreground">Vendor Analysis</h2>
          </div>
          <p className="mt-0.5 text-xs text-violet-600">Advisory — AI generated</p>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            {vendorAnalysis.map((entry) => (
              <div key={entry.vendorName} className="rounded border border-border p-4">
                <h3 className="font-heading text-base text-foreground">{entry.vendorName}</h3>
                <dl className="mt-2 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">Strengths</dt>
                    <dd className="text-foreground">{entry.strengths}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">Weaknesses</dt>
                    <dd className="text-foreground">{entry.weaknesses}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">Risk Notes</dt>
                    <dd className="text-foreground">{entry.riskNotes}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mb-8 rounded border border-border bg-card p-6">
        <h2 className="mb-4 font-heading text-lg text-foreground">Vendor Scorecard</h2>
        <div style={{ height: Math.max(120, barData.length * 40 + 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} layout="vertical" margin={{ left: 24, right: 24 }}>
              <XAxis type="number" domain={[0, 10]} hide />
              <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value) => [`${value}/10`, 'Weighted Score']} />
              <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                {barData.map((entry, index) => (
                  <Cell key={index} fill={scoreColor(entry.score)} />
                ))}
                <LabelList dataKey="score" position="right" className="text-xs font-medium" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mb-8 grid grid-cols-[1fr_auto] gap-8 rounded border border-border bg-card p-6">
        <div>
          <h2 className="mb-4 font-heading text-lg text-foreground">Compliance Risk Summary</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Vendor</th>
                <th className="pb-2 font-medium">High</th>
                <th className="pb-2 font-medium">Medium</th>
                <th className="pb-2 font-medium">Low</th>
                <th className="pb-2 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.vendorAccountId} className="border-b border-border last:border-0">
                  <td className="py-2 text-foreground">{v.companyName}</td>
                  <td className="py-2 text-red-600">{v.complianceFlags.high}</td>
                  <td className="py-2 text-amber-600">{v.complianceFlags.medium}</td>
                  <td className="py-2 text-slate-500">{v.complianceFlags.low}</td>
                  <td className="py-2 font-medium text-foreground">{v.complianceFlags.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="relative flex flex-col items-center justify-center">
          <div style={{ width: 200, height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} dataKey="value" innerRadius={55} outerRadius={80} strokeWidth={0}>
                  {donutData.map((entry, index) => (
                    <Cell key={index} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(value, name) => [value, name]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="pointer-events-none absolute flex flex-col items-center">
            <span className="font-heading text-2xl text-foreground">{totalFlags}</span>
            <span className="text-xs text-muted-foreground">Flags</span>
          </div>
          <div className="mt-3 space-y-1 text-sm">
            {donutData.map((entry) => (
              <div key={entry.name} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: entry.fill }} />
                <span className="text-foreground">
                  {entry.name}: {entry.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded border border-border bg-card p-6">
        <h2 className="mb-4 font-heading text-lg text-foreground">Key Terms Comparison</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="whitespace-nowrap pb-2 pr-4 font-medium">Term</th>
                {vendors.map((v) => (
                  <th key={v.vendorAccountId} className="whitespace-nowrap pb-2 pr-4 font-medium">
                    {v.companyName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {KEY_TERM_FIELDS.map((field) => (
                <tr key={field.key} className="border-b border-border align-top last:border-0">
                  <td className="py-2 pr-4 font-medium text-foreground">{field.label}</td>
                  {vendors.map((v) => (
                    <td key={v.vendorAccountId} className="max-w-xs py-2 pr-4 text-muted-foreground">
                      {(v.keyTerms as Record<string, ReportVendor['keyTerms'][string]>)[field.key]?.toString() ??
                        '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
