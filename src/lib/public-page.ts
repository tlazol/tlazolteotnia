import { createCspNonce, createHtmlSecurityHeaders } from './security-headers'

export type PageTemplate = { parts: string[]; preload?: string }

// Only exact, public page URLs captured at build time can use a template.
// Query handling, redirects, server functions and the live API keep their
// existing paths. No request data is saved between visitors.
export function publicPage(request: Request, pages: ReadonlyMap<string, PageTemplate>) {
  if (!pages.size || (request.method !== 'GET' && request.method !== 'HEAD')) return
  const url = new URL(request.url)
  if (url.search) return
  const template = pages.get(url.pathname)
  if (!template) return

  const nonce = createCspNonce()
  return new Response(request.method === 'HEAD' ? null : template.parts.join(nonce), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      ...(template.preload ? { Link: template.preload } : {}),
      ...createHtmlSecurityHeaders(nonce)
    }
  })
}
