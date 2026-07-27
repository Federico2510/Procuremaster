export default function VendorInviteExpiredPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm rounded border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="mb-2 font-heading text-2xl text-card-foreground">Link expired</h1>
        <p className="text-sm text-muted-foreground">
          This invite link has expired or is no longer valid. Please contact the procurement team
          at your organisation contact to request a new invitation.
        </p>
      </div>
    </div>
  )
}
