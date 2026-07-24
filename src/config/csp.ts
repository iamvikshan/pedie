type ContentSecurityPolicyOptions = {
  supabaseHostname: string
  cdnHostname: string
  includeVercelToolbar: boolean
  isDev?: boolean | undefined
}

export function buildContentSecurityPolicy({
  supabaseHostname,
  cdnHostname,
  includeVercelToolbar,
  isDev = false,
}: ContentSecurityPolicyOptions): string {
  const devEval = isDev ? " 'unsafe-eval'" : ""
  const toolbarScript = includeVercelToolbar ? " https://vercel.live" : ""
  const toolbarConnect = includeVercelToolbar
    ? " https://vercel.live wss://ws-us3.pusher.com"
    : ""
  const toolbarImages = includeVercelToolbar
    ? " https://vercel.live https://vercel.com"
    : ""
  const toolbarFrames = includeVercelToolbar ? " https://vercel.live" : ""
  const toolbarStyles = includeVercelToolbar ? " https://vercel.live" : ""
  const toolbarFonts = includeVercelToolbar
    ? " https://vercel.live https://assets.vercel.com"
    : ""

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${devEval} https://challenges.cloudflare.com https://va.vercel-scripts.com${toolbarScript}`,
    `style-src 'self' 'unsafe-inline'${toolbarStyles}`,
    `img-src 'self' blob: data: https://${supabaseHostname} https://${cdnHostname}${toolbarImages}`,
    `font-src 'self' data:${toolbarFonts}`,
    `connect-src 'self' https://${supabaseHostname} wss://${supabaseHostname} https://api.paypal.com https://api-m.sandbox.paypal.com https://challenges.cloudflare.com https://vitals.vercel-insights.com${toolbarConnect}`,
    `frame-src 'self' https://www.sandbox.paypal.com https://www.paypal.com https://challenges.cloudflare.com${toolbarFrames}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ")
}
