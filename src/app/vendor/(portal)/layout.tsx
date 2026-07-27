import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { VendorShell } from '@/components/layout/vendor-shell'

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: vendorAccount } = await supabase
    .from('vendor_accounts')
    .select('company_name')
    .eq('auth_user_id', user.id)
    .single()

  return <VendorShell companyName={vendorAccount?.company_name ?? 'Vendor'}>{children}</VendorShell>
}
