export function extractionPrompt(documentText: string): string {
  return `You are analysing a vendor proposal or contract document submitted as part of a procurement RFP process. Extract the following fields from the document text below. If a field is not mentioned in the document, use null.

Return ONLY a JSON object with exactly this shape (no markdown, no commentary):
{
  "vendorName": string | null,
  "companyOverview": string | null,
  "pricing": string | null,
  "paymentTerms": string | null,
  "deliveryTimeline": string | null,
  "sla": string | null,
  "warranty": string | null,
  "terminationConditions": string | null,
  "dataPrivacy": string | null,
  "keyDifferentiators": string | null
}

Document text:
"""
${documentText}
"""`
}

export function criteriaSuggestionPrompt(rfpTitle: string, rfpDescription: string, documentTexts: string[]): string {
  return `You are helping a procurement team define scoring criteria for an RFP titled "${rfpTitle}".

RFP description: ${rfpDescription}

The following vendor documents have been submitted so far:
${documentTexts.map((t, i) => `--- Document ${i + 1} ---\n${t.slice(0, 5000)}`).join('\n\n')}

Suggest between 5 and 10 scoring criteria appropriate for evaluating vendor proposals against this RFP. Common examples include Commercial Competitiveness, Technical Capability, Delivery Reliability, Compliance Posture, and Financial Stability — but tailor them to what this RFP actually needs.

Each criterion must have a suggested weight as a percentage. All weights together MUST sum to exactly 100.

Return ONLY a JSON object with exactly this shape (no markdown, no commentary):
{
  "criteria": [
    { "name": string, "description": string, "weight": number }
  ]
}`
}

export function scoringPrompt(
  vendorName: string,
  extractedData: Record<string, unknown>,
  criteria: { name: string; description: string | null }[]
): string {
  return `You are scoring a vendor's proposal against a set of confirmed evaluation criteria for a procurement RFP.

Vendor: ${vendorName}

Extracted proposal data:
${JSON.stringify(extractedData, null, 2)}

Criteria to score against:
${criteria.map((c) => `- ${c.name}${c.description ? `: ${c.description}` : ''}`).join('\n')}

For each criterion, give a score from 0 to 10 (can include one decimal place) and a short reasoning note explaining the score based on the extracted data.

Return ONLY a JSON object with exactly this shape (no markdown, no commentary):
{
  "scores": [
    { "criterionName": string, "score": number, "reasoning": string }
  ]
}`
}

export function compliancePrompt(documentText: string): string {
  return `You are a procurement compliance analyst reviewing a vendor contract or proposal document for financial and regulatory/legal risks.

Check specifically for these categories of risk:
Financial: unfavourable payment terms (e.g. full upfront payment, unusually short payment windows), excessive penalty clauses, hidden or ambiguous fee structures, price escalation clauses without caps, auto-renewal clauses with short opt-out windows.
Regulatory/Legal: missing or weak limitation of liability clauses, unilateral contract modification rights granted to the vendor, jurisdiction/governing law clauses inconsistent with the buyer's location, intellectual property ownership ambiguity, absence of data breach notification obligations.

For each risk you find, classify its flagType as one of exactly: "payment_terms", "penalty_clause", "fee_structure", "price_escalation", "auto_renewal", "liability_limitation", "unilateral_modification", "jurisdiction", "ip_ownership", "data_breach_notification".
Classify severity as exactly one of: "high", "medium", "low".

If no risks are found, return an empty flags array.

Document text:
"""
${documentText}
"""

Return ONLY a JSON object with exactly this shape (no markdown, no commentary):
{
  "flags": [
    { "flagType": string, "severity": string, "clauseText": string, "explanation": string }
  ]
}`
}

export type ReportVendorSummary = {
  vendorName: string
  weightedScore: number
  complianceFlags: { high: number; medium: number; low: number; total: number }
  criteria: { name: string; weight: number; score: number | null; reasoning: string | null }[]
  keyTerms: Record<string, unknown>
}

const KEY_TERM_LABELS: Record<string, string> = {
  pricing: 'Pricing',
  paymentTerms: 'Payment Terms',
  deliveryTimeline: 'Delivery Timeline',
  sla: 'SLA',
  warranty: 'Warranty',
  terminationConditions: 'Termination Conditions',
  dataPrivacy: 'Data Privacy',
}

export function reportPrompt(rfpTitle: string, vendorSummaries: ReportVendorSummary[]): string {
  return `You are writing a detailed vendor comparison report for a procurement team, for the RFP "${rfpTitle}".

Vendor results:
${vendorSummaries
  .map((v) => {
    const criteriaLines = v.criteria
      .map((c) => `    - ${c.name} (weight ${c.weight}%): ${c.score ?? 'n/a'}/10 — ${c.reasoning ?? 'no reasoning recorded'}`)
      .join('\n')
    const keyTermLines = Object.entries(KEY_TERM_LABELS)
      .filter(([key]) => v.keyTerms[key] !== undefined && v.keyTerms[key] !== null)
      .map(([key, label]) => `    - ${label}: ${v.keyTerms[key]}`)
      .join('\n')
    return `- ${v.vendorName}: weighted score ${v.weightedScore.toFixed(1)}/10, compliance flags (high: ${v.complianceFlags.high}, medium: ${v.complianceFlags.medium}, low: ${v.complianceFlags.low})
  Per-criterion scores:
${criteriaLines || '    (none)'}
  Key terms:
${keyTermLines || '    (none extracted)'}`
  })
  .join('\n\n')}

Write a one-paragraph executive summary (3-5 sentences) summarising the evaluation and identifying the recommended vendor. Then give a brief one-to-two sentence rationale for the recommendation, naming the single best vendor by their weighted score (and factoring in compliance risk if scores are close). Then, for EVERY vendor listed above, write a short per-vendor analysis: 1-2 sentences on their strengths, 1-2 sentences on their weaknesses, and a brief risk note (mention compliance flags and any concerning key terms — payment terms, penalty clauses, auto-renewal, etc. — or say "No significant risks identified" if there are none).

Return ONLY a JSON object with exactly this shape (no markdown, no commentary):
{
  "executiveSummary": string,
  "recommendedVendor": string,
  "recommendationRationale": string,
  "vendorAnalysis": [
    { "vendorName": string, "strengths": string, "weaknesses": string, "riskNotes": string }
  ]
}`
}
