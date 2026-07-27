import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'

export function runSql(sql: string): string {
  return execFileSync('docker', [
    'exec',
    '-i',
    'supabase_db_AI_Procurement_Platform',
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-t',
    '-A',
    '-c',
    sql,
  ])
    .toString()
    .trim()
}

/**
 * Seeds an RFP that already has one submitted, scored vendor — bypassing the
 * real Gemini extraction/criteria/scoring pipeline (that pipeline has its own
 * dedicated coverage in ai-processing.spec.ts). Approvals and contracts specs
 * care about what happens *after* scoring, not about re-deriving it, and
 * seeding directly keeps them independent of both other spec files and the
 * free-tier Gemini quota.
 */
export function seedScoredRfp(label: string) {
  const rfpId = randomUUID()
  const vendorId = randomUUID()
  const entryId = randomUUID()
  const submissionId = randomUUID()
  const criterionId = randomUUID()
  const rfpTitle = `${label} ${Date.now()}`
  const vendorCompany = `${label} Vendor ${Date.now()}`

  const orgId = runSql(
    `select org_id from public.profiles where role = 'procurement_manager' limit 1;`
  )
  const pmId = runSql(`select id from public.profiles where role = 'procurement_manager' limit 1;`)

  runSql(`
    insert into public.rfps (id, org_id, created_by, title, description, department, status)
    values ('${rfpId}', '${orgId}', '${pmId}', '${rfpTitle}', 'Seeded directly for E2E testing.', 'IT', 'under_evaluation');

    insert into public.vendor_accounts (id, org_id, company_name, contact_name, email)
    values ('${vendorId}', '${orgId}', '${vendorCompany}', 'Seed Contact', 'seed-${Date.now()}@newvendor-demo.test');

    insert into public.rfp_vendor_entries (id, org_id, rfp_id, vendor_account_id, status)
    values ('${entryId}', '${orgId}', '${rfpId}', '${vendorId}', 'submitted');

    insert into public.submissions (id, org_id, rfp_id, vendor_account_id, rfp_vendor_entry_id, status, submitted_at)
    values ('${submissionId}', '${orgId}', '${rfpId}', '${vendorId}', '${entryId}', 'submitted', now());

    insert into public.evaluation_criteria (id, org_id, evaluation_id, name, weight, sort_order, is_ai_suggested)
    select '${criterionId}', '${orgId}', e.id, 'Overall Fit', 100, 0, false
    from public.evaluations e where e.rfp_id = '${rfpId}';

    update public.evaluations
    set status = 'scored', scoring_run_count = 1, last_scored_at = now()
    where rfp_id = '${rfpId}';

    insert into public.vendor_scores (org_id, evaluation_id, criterion_id, vendor_account_id, scoring_run, ai_score, ai_reasoning, ai_scored_at)
    select '${orgId}', e.id, '${criterionId}', '${vendorId}', 1, 8.5, 'Seeded score for E2E testing.', now()
    from public.evaluations e where e.rfp_id = '${rfpId}';
  `)

  return { rfpId, rfpTitle, vendorId, vendorCompany }
}

/** Seeds a standalone active contract, independent of the approval flow. */
export function seedContract(label: string) {
  const rfpId = randomUUID()
  const vendorId = randomUUID()
  const approvalId = randomUUID()
  const contractId = randomUUID()
  const title = `${label} ${Date.now()}`
  const vendorCompany = `${label} Vendor ${Date.now()}`

  const orgId = runSql(`select org_id from public.profiles where role = 'procurement_manager' limit 1;`)
  const pmId = runSql(`select id from public.profiles where role = 'procurement_manager' limit 1;`)
  const faId = runSql(`select id from public.profiles where role = 'finance_approver' limit 1;`)

  runSql(`
    insert into public.rfps (id, org_id, created_by, title, description, department, status)
    values ('${rfpId}', '${orgId}', '${pmId}', '${title}', 'Seeded directly for E2E testing.', 'IT', 'contracted');

    insert into public.vendor_accounts (id, org_id, company_name, contact_name, email)
    values ('${vendorId}', '${orgId}', '${vendorCompany}', 'Seed Contact', 'seed-contract-${Date.now()}@newvendor-demo.test');

    insert into public.approval_requests (id, org_id, rfp_id, vendor_account_id, evaluation_id, submitted_by, submitted_to, status, sla_due_at, decided_by, decided_at)
    select '${approvalId}', '${orgId}', '${rfpId}', '${vendorId}', e.id, '${pmId}', '${faId}', 'approved', now(), '${faId}', now()
    from public.evaluations e where e.rfp_id = '${rfpId}';

    insert into public.contracts (id, org_id, rfp_id, vendor_account_id, approval_request_id, title, value, currency, start_date, end_date, alert_days, status)
    values ('${contractId}', '${orgId}', '${rfpId}', '${vendorId}', '${approvalId}', '${title} — Contract', 12000, 'USD', current_date, current_date + interval '1 year', 90, 'active');
  `)

  return { rfpId, contractId, title: `${title} — Contract`, vendorCompany }
}
