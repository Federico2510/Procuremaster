import { PageHeader } from '@/components/layout/page-header'

export default function OrganisationSettingsPage() {
  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Organisation Profile"
        description="Manage your organisation's name, logo, and default currency."
      />
      <p className="text-sm text-muted-foreground">
        Organisation settings built in Phase 9.
      </p>
    </div>
  )
}
