import { PageHeader } from '@/components/layout/page-header'

export default function ScoringTemplatesPage() {
  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Scoring Criteria Templates"
        description="Reusable evaluation criteria sets your team can apply to new RFPs."
      />
      <p className="text-sm text-muted-foreground">
        Scoring templates built in a later phase.
      </p>
    </div>
  )
}
