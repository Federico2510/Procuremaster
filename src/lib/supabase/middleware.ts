import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'
import { decodeAppMetadata } from '@/lib/supabase/jwt'

const PUBLIC_PATHS = ['/login', '/signup', '/onboarding', '/reset-password']
const VENDOR_PUBLIC_PATHS = ['/vendor/invite']

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  const isPublicPath =
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    VENDOR_PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname === '/404' ||
    pathname === '/500'

  // Unauthenticated user hitting a protected route -> /login
  if ((error || !user) && !isPublicPath && pathname !== '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    const redirectResponse = NextResponse.redirect(url)
    // The login page reads this once on mount and clears it immediately —
    // maxAge only needs to survive the redirect + page load, but dev-mode
    // on-demand compilation of /login can itself take several seconds, so
    // 10s was cutting it too close and let the cookie expire before the
    // client ever saw it.
    redirectResponse.cookies.set('post_login_toast', 'session_expired', { maxAge: 60 })
    return redirectResponse
  }

  if (user && !error) {
    // user.app_metadata reflects the raw auth.users.raw_app_meta_data column,
    // not the org_id/role/user_type claims injected by custom_access_token_hook
    // at token-issuance time — those only exist in the JWT payload itself.
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const appMetadata = session ? decodeAppMetadata(session.access_token) : {}
    const isVendor = appMetadata.user_type === 'vendor'

    // Authenticated user hitting /login or /signup -> their home
    if (pathname === '/login' || pathname === '/signup') {
      const url = request.nextUrl.clone()
      url.pathname = isVendor ? '/vendor' : '/dashboard'
      return NextResponse.redirect(url)
    }

    // Vendor users are confined to /vendor/*
    if (isVendor && !pathname.startsWith('/vendor')) {
      const url = request.nextUrl.clone()
      url.pathname = '/vendor'
      return NextResponse.redirect(url)
    }

    // Internal users never see the vendor portal
    if (!isVendor && pathname.startsWith('/vendor') && !pathname.startsWith('/vendor/invite')) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  return response
}
