import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { signupSchema } from '@/lib/schemas/auth'

export async function POST(request: Request) {
  const body = await request.json()
  const parsed = signupSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'validation_error' },
      { status: 400 }
    )
  }

  const { orgName, fullName, email, password } = parsed.data
  const supabase = createClient()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        role: 'procurement_manager',
        org_name: orgName,
        full_name: fullName,
      },
    },
  })

  if (error) {
    return NextResponse.json({ error: error.message, code: 'signup_failed' }, { status: 400 })
  }

  return NextResponse.json({ user: data.user }, { status: 201 })
}
