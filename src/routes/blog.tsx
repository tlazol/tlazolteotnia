import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { isLegacyBlogIndex } from '#/lib/legacy-redirect'

export const Route = createFileRoute('/blog')({
  beforeLoad: ({ location }) => {
    const legacyRedirect = getLegacyBlogRedirect(location.pathname)
    if (legacyRedirect) throw legacyRedirect
  },
  component: Outlet
})

export function getLegacyBlogRedirect(pathname: string) {
  if (isLegacyBlogIndex(pathname)) {
    return redirect({ to: '/', statusCode: 301 })
  }
  return undefined
}
