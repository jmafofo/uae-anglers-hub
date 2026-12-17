import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { LOCALE_COOKIE } from '@/lib/i18n/config'
import { PATH_LOCALE_HEADER, hasLocalePath, splitLocalePath } from '@/lib/i18n/paths'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request,
  })

  const pathname = request.nextUrl.pathname

  // ── Language addresses: /ar/spots/x shows /spots/x in Arabic ─────────────────
  const [pathLocale, rest] = splitLocalePath(pathname)
  if (pathLocale) {
    const url = request.nextUrl.clone()
    url.pathname = rest
    // Pages not translated in full have no Arabic address: go to the English one, keeping the choice.
    const res = hasLocalePath(rest)
      ? NextResponse.rewrite(url, { request: { headers: withHeader(request.headers, PATH_LOCALE_HEADER, pathLocale) } })
      : NextResponse.redirect(url, 308)
    // Remember the language, so links from this page (to /spots/y) stay in it.
    res.cookies.set(LOCALE_COOKIE, pathLocale, { path: '/', maxAge: 365 * 86400, sameSite: 'lax' })
    return res
  }

  // ── CORS headers for /api/* ────────────────────────────────────────────────
  if (pathname.startsWith('/api/')) {
    const allowedOrigin = process.env.NEXT_PUBLIC_APP_URL || request.headers.get('origin') || '*'
    response.headers.set('Access-Control-Allow-Origin', allowedOrigin)
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    response.headers.set('Access-Control-Allow-Credentials', 'true')
    response.headers.set('Vary', 'Origin')

    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: response.headers })
    }
  }

  const isAdminApi = pathname.startsWith('/api/admin/')

  // Admin pages are not checked here: web sessions live in localStorage, so a page
  // request never carries one. The pages are client-side shells that gate themselves
  // and hold no data; every admin API below is checked here and again in its handler.
  if (!isAdminApi) {
    return response
  }

  // ── Session via cookies (SSR) ──────────────────────────────────────────────
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headersToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })
          response = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, {
              ...options,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
              httpOnly: true,
            })
          })
          Object.entries(headersToSet).forEach(([key, value]) => {
            response.headers.set(key, value)
          })
        },
      },
    }
  )

  let { data: { user } } = await supabase.auth.getUser()
  let db: Pick<typeof supabase, 'from'> = supabase

  // Fallback to Bearer token for API routes (mobile / explicit tokens)
  if (!user) {
    const authHeader = request.headers.get('authorization')
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7)
      const sb = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      )
      const { data: { user: bearerUser } } = await sb.auth.getUser()
      user = bearerUser
      db = sb
    }
  }

  // ── Auth check ─────────────────────────────────────────────────────────────
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // ── Admin check ────────────────────────────────────────────────────────────
  const { data: profile } = await db
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (!profile?.is_admin) {
    return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 })
  }

  return response
}

function withHeader(h: Headers, name: string, value: string) {
  const out = new Headers(h)
  out.set(name, value)
  return out
}

export const config = {
  // One pair per language in PATH_LOCALES (lib/i18n/paths.ts).
  matcher: ['/api/:path*', '/ar', '/ar/:path*'],
}
