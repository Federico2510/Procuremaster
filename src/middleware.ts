import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all page request paths except:
     * - api routes (each route handles its own auth check and returns JSON,
     *   never an HTML redirect — a redirected fetch() response breaks res.ok
     *   checks and JSON parsing on the client)
     * - _next/static, _next/image (Next.js internals)
     * - favicon.ico, fonts, images
     */
    '/((?!api|_next/static|_next/image|favicon.ico|fonts|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
