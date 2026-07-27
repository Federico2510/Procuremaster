import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { TopBar } from '@/components/layout/top-bar'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, avatar_url')
    .eq('id', user.id)
    .single()

  if (!profile) {
    redirect('/login')
  }

  return (
    <div className="grid h-screen grid-cols-[256px_1fr]">
      <Sidebar
        role={profile.role}
        fullName={profile.full_name}
        email={user.email ?? ''}
        avatarUrl={profile.avatar_url}
      />
      <div className="flex flex-col overflow-y-auto">
        <TopBar fullName={profile.full_name} email={user.email ?? ''} avatarUrl={profile.avatar_url} />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  )
}
