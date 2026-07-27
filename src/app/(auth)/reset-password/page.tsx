'use client'

import { useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'
import { requestResetSchema } from '@/lib/schemas/auth'

export default function RequestResetPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const parsed = requestResetSchema.safeParse({ email })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address')
      return
    }

    setSending(true)
    const supabase = createClient()
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password/confirm`,
    })
    setSending(false)

    // Always show success regardless of whether the email exists (security)
    toast.success('If that email exists, a reset link has been sent.')
    router.push('/login')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-8 text-center font-heading text-4xl text-foreground">ProcureMaster</h1>

        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-1.5 font-heading text-2xl text-card-foreground">Reset your password</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            Enter your email address and we&apos;ll send you a link to reset your password.
          </p>

          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                className="mt-1.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {error && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="size-3" />
                  {error}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={sending}>
              {sending && <Loader2 className="size-4 animate-spin" />}
              Send Reset Link
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
