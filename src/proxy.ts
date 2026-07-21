import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { SITE_DOMAIN } from "@/config"

export function proxy(request: NextRequest) {
  const response = NextResponse.next()
  const hostname = request.headers.get("host") ?? ""

  // Apply noindex header on all non-production hostnames (staging/preview/localhost)
  if (!hostname.includes(SITE_DOMAIN)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
  }

  return response
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
