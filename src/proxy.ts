import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { SITE_DOMAIN } from "@/config"
import { createMiddlewareClient } from "@lib/supabase/middleware"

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
  // claim active staff. Defence-in-depth, and only runs on /elpida so storefront
  // requests stay light — the (elpida) layout re-checks the staff_members roster
  // (instant revoke), which is the authoritative gate.
  if (pathname === "/elpida" || pathname.startsWith("/elpida/")) {
    const response = NextResponse.next({ request })
    const supabase = createMiddlewareClient(request, response)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const meta = user?.app_metadata as { is_staff?: boolean } | undefined
    const isStaff = meta?.is_staff

    if (!user || isStaff !== true) {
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
