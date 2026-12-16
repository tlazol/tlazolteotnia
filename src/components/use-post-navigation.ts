import {
  useLocation,
  useMatch,
  useMatchRoute,
  useNavigate,
  useRouter
} from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { type Locale, localeRoutes } from '#/lib/locale'
import { shouldClosePostByHistoryBack } from '#/lib/post-modal'

export function usePostNavigation(locale: Locale) {
  const routes = localeRoutes[locale]
  const router = useRouter()
  const matchRoute = useMatchRoute()
  // A pending match opens the modal immediately while the post loader runs.
  const postParams =
    matchRoute({ to: routes.post, pending: true, includeSearch: false }) ||
    matchRoute({ to: routes.post, includeSearch: false })
  const openSlug = postParams ? postParams.slug : null
  const match = useMatch({
    from: routes.postId,
    shouldThrow: false,
    select: (match) => ({ slug: match.params.slug, title: match.loaderData?.post.title })
  })
  const navigate = useNavigate({ from: '/' })
  // Posts opened from the island close by going back, so they do not stack history entries.
  const historyIndex = useLocation({ select: (location) => location.state.__TSR_index })
  const townHistoryIndex = useRef<number | null>(null)
  useEffect(() => {
    if (!openSlug) townHistoryIndex.current = historyIndex
  }, [openSlug, historyIndex])
  function closePost() {
    const index = router.history.location.state.__TSR_index
    if (shouldClosePostByHistoryBack(townHistoryIndex.current, index)) router.history.back()
    else void navigate({ to: routes.home, search: {} })
  }

  const loaded = openSlug === match?.slug
  return { openSlug, loaded, title: loaded ? match?.title : undefined, closePost }
}
