'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { createClient } from '@/lib/supabase/client'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { loginSchema, requestResetSchema, type LoginFormValues } from '@/lib/schemas/auth'

export default function LoginPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSending, setResetSending] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) })

  // middleware.ts sets this cookie when it redirects an unauthenticated user
  // away from a protected route, so the reason for landing back on /login
  // isn't silently lost.
  useEffect(() => {
    if (document.cookie.split('; ').some((c) => c === 'post_login_toast=session_expired')) {
      toast.info('Your session has expired. Please sign in again.')
      document.cookie = 'post_login_toast=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/'
    }
  }, [])

  async function onSubmit(values: LoginFormValues) {
    setServerError(null)
    const supabase = createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })

    if (error) {
      setServerError('Invalid email or password')
      return
    }

    const appMetadata = decodeAppMetadata(data.session.access_token)

    // The custom_access_token_hook only injects org_id/role/user_type for
    // profiles/vendor_accounts with is_active = true. If those claims are
    // missing, the account exists in auth.users but has been deactivated.
    if (!appMetadata.org_id || !appMetadata.user_type) {
      setServerError('Your account has been disabled. Contact your administrator.')
      await supabase.auth.signOut()
      return
    }

    router.push(appMetadata.user_type === 'vendor' ? '/vendor' : '/dashboard')
    router.refresh()
  }

  async function onSendReset() {
    setResetError(null)
    const parsed = requestResetSchema.safeParse({ email: resetEmail })
    if (!parsed.success) {
      setResetError(parsed.error.issues[0]?.message ?? 'Enter a valid email address')
      return
    }

    setResetSending(true)
    const supabase = createClient()
    await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/reset-password/confirm`,
    })
    setResetSending(false)

    // Always show success regardless of whether the email exists (security)
    setResetOpen(false)
    setResetEmail('')
    toast.success('If that email exists, a reset link has been sent.')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-8 text-center font-heading text-4xl text-foreground">ProcureMaster</h1>

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                className="mt-1.5"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              {errors.email && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3" />
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="mt-1.5"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {serverError && (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                {serverError}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              <span className={isSubmitting ? 'sr-only' : undefined}>Sign In</span>
              {isSubmitting && <span aria-hidden="true">Signing in…</span>}
            </Button>

            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="block w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
            >
              Forgot password?
            </button>
          </form>
        </div>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter your email address and we&apos;ll send you a link to reset your password.
            </DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor="reset-email">Email</Label>
            <Input
              id="reset-email"
              type="email"
              className="mt-1.5"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            {resetError && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="size-3" />
                {resetError}
              </p>
            )}
          </div>

          <Button onClick={onSendReset} disabled={resetSending} className="w-full">
            {resetSending && <Loader2 className="size-4 animate-spin" />}
            Send Reset Link
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
