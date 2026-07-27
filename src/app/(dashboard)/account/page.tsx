'use client'

import { useEffect, useState } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageSpinner } from '@/components/ui/page-spinner'
import { createClient } from '@/lib/supabase/client'

export default function AccountPage() {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      setEmail(user.email ?? '')
      const { data } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()
      if (data) setFullName(data.full_name)
      setLoading(false)
    })
  }, [])

  async function onSaveProfile() {
    setSavingProfile(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', user.id)
      if (error) {
        toast.error('Could not save profile')
      } else {
        toast.success('Settings saved')
      }
    }
    setSavingProfile(false)
  }

  async function onUpdatePassword() {
    setPasswordError(null)

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }

    setSavingPassword(true)
    const supabase = createClient()

    // Re-authenticate with the current password before changing it.
    const { error: reauthError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
    if (reauthError) {
      setPasswordError('Current password is incorrect')
      setSavingPassword(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPassword(false)

    if (error) {
      setPasswordError(error.message)
      return
    }

    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    toast.success('Password updated')
  }

  if (loading) {
    return <PageSpinner />
  }

  return (
    <div className="px-8 py-8">
      <PageHeader title="My Account" description="Manage your personal profile and password." />

      <div className="max-w-lg space-y-8">
        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-5 font-heading text-2xl text-card-foreground">Profile</h2>
          <div className="space-y-5">
            <div>
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                className="mt-1.5"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" className="mt-1.5" value={email} disabled readOnly />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Contact your administrator to change your email.
              </p>
            </div>
            <Button onClick={onSaveProfile} disabled={savingProfile}>
              {savingProfile && <Loader2 className="size-4 animate-spin" />}
              Save Profile
            </Button>
          </div>
        </div>

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-5 font-heading text-2xl text-card-foreground">Change Password</h2>
          <div className="space-y-5">
            <div>
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                className="mt-1.5"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                className="mt-1.5"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="confirmNewPassword">Confirm New Password</Label>
              <Input
                id="confirmNewPassword"
                type="password"
                className="mt-1.5"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {passwordError && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3" />
                  {passwordError}
                </p>
              )}
            </div>
            <Button onClick={onUpdatePassword} disabled={savingPassword}>
              {savingPassword && <Loader2 className="size-4 animate-spin" />}
              Update Password
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
