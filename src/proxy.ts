import { createServerClient } from "@supabase/ssr"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { config as appConfig, SITE_DOMAIN } from "@/config"

function applyNoindex(response: NextResponse, hostname: string): void {
  // Apply noindex header on all non-production hostnames (staging/preview/localhost)
  if (!hostname.includes(SITE_DOMAIN)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl
  const hostname = request.headers.get("host") ?? ""

  // Coarse edge gate for the /elpida back office: block anyone whose JWT doesn't
  // claim active staff. This is defence-in-depth and only runs on /elpida, so
  // storefront requests stay light. The (elpida) layout re-checks against the
  // staff_members roster (instant revoke) — that is the authoritative gate.
  if (pathname === "/elpida" || pathname.startsWith("/elpida/")) {
    let response = NextResponse.next({ request })
    const supabase = createServerClient(
      appConfig.supabaseUrl,
      appConfig.supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value)
            })
            response = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options)
            })
          },
        },
      },
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()
    const meta = user?.app_metadata as { is_staff?: boolean } | undefined

    if (!user || meta?.is_staff !== true) {
      // Don't reveal the admin area to non-staff — render the not-found page.
      return NextResponse.rewrite(new URL("/not-found", request.url))
    }

    applyNoindex(response, hostname)
    return response
  }

  const response = NextResponse.next()
  applyNoindex(response, hostname)
  return response
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
