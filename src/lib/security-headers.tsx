export function createHtmlSecurityHeaders(nonce: string) {
  return {
    ...commonSecurityHeaders,
    'Content-Security-Policy': createContentSecurityPolicy(nonce)
  }
}

export function createCspNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}

function createContentSecurityPolicy(nonce: string) {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, ...analyticsScriptSources]
  const connectSrc = ["'self'", ...analyticsConnectSources]

  if (import.meta.env.DEV) {
    scriptSrc.push("'unsafe-eval'")
    connectSrc.push(
      'http://localhost:*',
      'ws://localhost:*',
      'http://127.0.0.1:*',
      'ws://127.0.0.1:*'
    )
  }

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    `connect-src ${connectSrc.join(' ')}`,
    "frame-src 'self' https://www.youtube-nocookie.com",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'"
  ].join('; ')
}

// Google Analytics 4 (src/lib/analytics.ts). Its beacons also go to regional
// google-analytics.com hosts, hence the wildcards; images are already https:.
// gtag.js also posts to the bare analytics.google.com, to www.google.com and to
// stats.g.doubleclick.net; a wildcard does not match the bare host, so those are
// listed too (they were blocked in production and logged as console errors).
const analyticsScriptSources = ['https://www.googletagmanager.com']
const analyticsConnectSources = [
  'https://*.google-analytics.com',
  'https://analytics.google.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
  'https://www.google.com',
  'https://stats.g.doubleclick.net'
]

const commonSecurityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000'
} as const
