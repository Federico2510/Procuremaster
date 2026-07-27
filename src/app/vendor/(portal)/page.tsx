'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/status-badge'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { useVendorRfps } from '@/lib/queries/vendor'

export default function VendorHomePage() {
  const [fullName, setFullName] = useState('')
  const { data, isLoading } = useVendorRfps()

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data: vendorAccount } = await supabase
        .from('vendor_accounts')
        .select('contact_name')
        .eq('auth_user_id', user.id)
        .single()
      if (vendorAccount) setFullName(vendorAccount.contact_name)
    })
  }, [])

  const rfps = data?.rfps ?? []

  return (
    <div className="px-8 py-8">
      <h1 className="mb-6 font-heading text-3xl text-foreground">Welcome, {fullName || 'there'}</h1>

      <div className="overflow-hidden rounded border border-border bg-card shadow-sm">
        <div className="border-b border-border px-6 py-4">
          <h2 className="font-heading text-2xl text-card-foreground">My RFPs</h2>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : rfps.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            You have not been invited to any RFPs yet.
          </p>
        ) : (
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  RFP Title
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Organisation
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Submission Deadline
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground" />
              </tr>
            </thead>
            <tbody>
              {rfps.map((rfp) => (
                <tr key={rfp.entryId} className="border-b border-border last:border-0 hover:bg-accent/40">
                  <td className="px-4 py-3 text-sm text-foreground">{rfp.title}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{rfp.orgName}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {rfp.submissionDeadline
                      ? new Date(rfp.submissionDeadline).toLocaleDateString()
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={rfp.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/vendor/rfp/${rfp.rfpId}`}>View / Submit</Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
