'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, AlertCircle, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { decodeAppMetadata } from '@/lib/supabase/jwt'
import { invitableRoleSchema, type TeamInviteValues } from '@/lib/schemas/team-invite'

const STEPS = [1, 2, 3] as const

function ProgressIndicator({ current }: { current: number }) {
  return (
    <div className="mb-8 flex items-center gap-2">
      {STEPS.map((step) => (
        <div
          key={step}
          className={`h-1.5 flex-1 rounded-full ${step <= current ? 'bg-primary' : 'bg-muted'}`}
        />
      ))}
    </div>
  )
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-muted/30">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <OnboardingWizard />
    </Suspense>
  )
}

function OnboardingWizard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const step = Number(searchParams.get('step') ?? '1')
  const [guardChecked, setGuardChecked] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data } = await supabase
        .from('profiles')
        .select('onboarding_complete')
        .eq('id', user.id)
        .single()

      if (data?.onboarding_complete) {
        router.replace('/dashboard')
      } else {
        setGuardChecked(true)
      }
    })
  }, [router])

  function goToStep(n: number) {
    router.push(`/onboarding?step=${n}`)
  }

  if (!guardChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-md">
        <h1 className="mb-8 text-center font-heading text-4xl text-foreground">ProcureMaster</h1>
        <div className="rounded border border-border bg-card p-6 shadow-sm">
          <ProgressIndicator current={step} />
          {step === 1 && <StepOrgProfile onNext={() => goToStep(2)} onSkip={() => goToStep(3)} />}
          {step === 2 && <StepInviteTeam onNext={() => goToStep(3)} onSkip={() => goToStep(3)} />}
          {step === 3 && <StepComplete />}
        </div>
      </div>
    </div>
  )
}

function StepOrgProfile({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const [orgName, setOrgName] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('organisations')
      .select('name, currency')
      .single()
      .then(({ data }) => {
        if (data) {
          setOrgName(data.name)
          setCurrency(data.currency)
        }
        setLoading(false)
      })
  }, [])

  async function onNextClick() {
    setError(null)
    if (!orgName.trim()) {
      setError('Organisation name is required')
      return
    }

    setSaving(true)
    const supabase = createClient()

    const {
      data: { session },
    } = await supabase.auth.getSession()

    let logoUrl: string | null = null
    if (logoFile && session) {
      const orgId = decodeAppMetadata(session.access_token).org_id
      const path = `${orgId}/logo.${logoFile.name.split('.').pop()}`
      const { error: uploadError } = await supabase.storage
        .from('org-assets')
        .upload(path, logoFile, { upsert: true })
      if (!uploadError) {
        logoUrl = path
      }
    }

    // No .eq() filter needed — the org_update RLS policy already scopes
    // this to the caller's own org (id = get_org_id()).
    await supabase
      .from('organisations')
      .update({ name: orgName, currency, ...(logoUrl ? { logo_url: logoUrl } : {}) })

    setSaving(false)
    onNext()
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div>
      <h2 className="mb-1.5 font-heading text-2xl text-card-foreground">Organisation Profile</h2>
      <p className="mb-5 text-sm text-muted-foreground">
        Confirm your organisation details before inviting your team.
      </p>

      <div className="space-y-5">
        <div>
          <Label htmlFor="orgName">
            Organisation Name<span className="text-destructive">*</span>
          </Label>
          <Input
            id="orgName"
            className="mt-1.5"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
          />
          {error && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-destructive">
              <AlertCircle className="size-3" />
              {error}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="logo">Logo (optional)</Label>
          <Input
            id="logo"
            type="file"
            accept="image/*"
            className="mt-1.5"
            onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <div>
          <Label htmlFor="currency">Default Currency</Label>
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger id="currency" className="mt-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="USD">USD</SelectItem>
              <SelectItem value="EUR">EUR</SelectItem>
              <SelectItem value="GBP">GBP</SelectItem>
              <SelectItem value="INR">INR</SelectItem>
              <SelectItem value="AUD">AUD</SelectItem>
              <SelectItem value="CAD">CAD</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={onNextClick} size="lg" className="w-full" disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          Next
        </Button>

        <button
          type="button"
          onClick={onSkip}
          className="block w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          Set up later
        </button>
      </div>
    </div>
  )
}

type InviteRow = { email: string; role: 'department_head' | 'finance_approver' }

function StepInviteTeam({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const [rows, setRows] = useState<InviteRow[]>([{ email: '', role: 'department_head' }])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function updateRow(index: number, patch: Partial<InviteRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  function addRow() {
    if (rows.length >= 10) return
    setRows((prev) => [...prev, { email: '', role: 'department_head' }])
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index))
  }

  async function onSendAndContinue() {
    setError(null)
    const validRows = rows.filter((r) => r.email.trim())
    if (validRows.length === 0) {
      onNext()
      return
    }

    const invites: TeamInviteValues[] = []
    for (const row of validRows) {
      const roleResult = invitableRoleSchema.safeParse(row.role)
      if (!row.email.includes('@') || !roleResult.success) {
        setError('Check that all email addresses and roles are valid')
        return
      }
      invites.push({ email: row.email, role: row.role })
    }

    setSending(true)
    const res = await fetch('/api/auth/invite-team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invites }),
    })
    setSending(false)

    if (res.ok) {
      toast.success(`Sent ${invites.length} invite${invites.length > 1 ? 's' : ''}`)
    } else {
      toast.error('Some invites could not be sent')
    }

    onNext()
  }

  return (
    <div>
      <h2 className="mb-1.5 font-heading text-2xl text-card-foreground">Invite Team Members</h2>
      <p className="mb-5 text-sm text-muted-foreground">
        Invite Department Heads and Finance Approvers to your organisation.
      </p>

      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              type="email"
              placeholder="Email address"
              value={row.email}
              onChange={(e) => updateRow(index, { email: e.target.value })}
            />
            <Select
              value={row.role}
              onValueChange={(value) => updateRow(index, { role: value as InviteRow['role'] })}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="department_head">Department Head</SelectItem>
                <SelectItem value="finance_approver">Finance Approver</SelectItem>
              </SelectContent>
            </Select>
            {rows.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeRow(index)}
                title="Remove row"
                aria-label="Remove row"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        ))}

        {rows.length < 10 && (
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            <Plus className="size-3.5" />
            Add another
          </button>
        )}

        {error && (
          <p className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle className="size-3" />
            {error}
          </p>
        )}

        <Button onClick={onSendAndContinue} size="lg" className="w-full" disabled={sending}>
          {sending && <Loader2 className="size-4 animate-spin" />}
          Send Invites &amp; Continue
        </Button>

        <button
          type="button"
          onClick={onSkip}
          className="block w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          Skip for now
        </button>
      </div>
    </div>
  )
}

function StepComplete() {
  const router = useRouter()
  const [finishing, setFinishing] = useState(false)

  async function onGoToDashboard() {
    setFinishing(true)
    await fetch('/api/auth/onboarding/complete', { method: 'PATCH' })
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="text-center">
      <h2 className="mb-1.5 font-heading text-2xl text-card-foreground">
        Your workspace is ready
      </h2>
      <p className="mb-6 text-sm text-muted-foreground">
        Your organisation has been set up. You can invite more team members anytime from Settings.
      </p>
      <Button onClick={onGoToDashboard} size="lg" className="w-full" disabled={finishing}>
        {finishing && <Loader2 className="size-4 animate-spin" />}
        Go to Dashboard
      </Button>
    </div>
  )
}
