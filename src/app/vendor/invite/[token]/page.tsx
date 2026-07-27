'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  vendorSignupSchema,
  vendorLoginSchema,
  type VendorSignupValues,
  type VendorLoginValues,
} from '@/lib/schemas/vendor-auth'

type InviteInfo = {
  orgName: string
  rfpTitle: string
  companyName: string
  email: string
  hasAccount: boolean
}

export default function VendorInviteAcceptPage() {
  const params = useParams<{ token: string }>()
  const router = useRouter()
  const [invite, setInvite] = useState<InviteInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [serverError, setServerError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/vendor/invite/${params.token}`)
      .then(async (res) => {
        if (!res.ok) {
          router.replace('/vendor/invite/expired')
          return
        }
        setInvite(await res.json())
        setLoading(false)
      })
      .catch(() => router.replace('/vendor/invite/expired'))
  }, [params.token, router])

  const signupForm = useForm<VendorSignupValues>({ resolver: zodResolver(vendorSignupSchema) })
  const loginForm = useForm<VendorLoginValues>({ resolver: zodResolver(vendorLoginSchema) })

  async function acceptInvite(payload: Record<string, string>) {
    setServerError(null)
    const res = await fetch(`/api/vendor/invite/${params.token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const body = await res.json()

    if (!res.ok) {
      if (body.code === 'expired') {
        router.replace('/vendor/invite/expired')
        return
      }
      setServerError(body.error ?? 'Something went wrong')
      return
    }

    router.push(`/vendor/rfp/${body.rfpId}`)
    router.refresh()
  }

  if (loading || !invite) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-8 text-center font-heading text-4xl text-foreground">ProcureMaster</h1>

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-1.5 font-heading text-2xl text-card-foreground">
            {invite.orgName} has invited you
          </h2>
          <p className="mb-5 text-sm text-muted-foreground">
            You&apos;ve been invited to submit a proposal for <strong>{invite.rfpTitle}</strong>.
          </p>

          {invite.hasAccount ? (
            <form
              onSubmit={loginForm.handleSubmit((v) => acceptInvite(v))}
              className="space-y-5"
              noValidate
            >
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" className="mt-1.5" value={invite.email} disabled readOnly />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  className="mt-1.5"
                  {...loginForm.register('password')}
                />
                {loginForm.formState.errors.password && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              {serverError && (
                <p className="flex items-center gap-1.5 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  {serverError}
                </p>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={loginForm.formState.isSubmitting}>
                {loginForm.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Accept Invite &amp; Continue
              </Button>
            </form>
          ) : (
            <form
              onSubmit={signupForm.handleSubmit((v) => acceptInvite(v))}
              className="space-y-5"
              noValidate
            >
              <div>
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" className="mt-1.5" {...signupForm.register('fullName')} />
                {signupForm.formState.errors.fullName && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {signupForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  className="mt-1.5"
                  defaultValue={invite.companyName}
                  {...signupForm.register('companyName')}
                />
                {signupForm.formState.errors.companyName && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {signupForm.formState.errors.companyName.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  className="mt-1.5"
                  {...signupForm.register('password')}
                />
                {signupForm.formState.errors.password && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {signupForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  className="mt-1.5"
                  {...signupForm.register('confirmPassword')}
                />
                {signupForm.formState.errors.confirmPassword && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="size-3" />
                    {signupForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>
              {serverError && (
                <p className="flex items-center gap-1.5 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  {serverError}
                </p>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={signupForm.formState.isSubmitting}>
                {signupForm.formState.isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Accept Invite &amp; Continue
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
