import {
  useLocation,
  useMatch,
  useMatchRoute,
  useNavigate,
  useRouter
} from '@tanstack/react-router'
import { type MouseEvent, useEffect, useRef } from 'react'
import { shouldClosePostByHistoryBack, shouldOpenPostModal } from '#/lib/post-modal'

export function usePostNavigation() {
  const router = useRouter()
  const matchRoute = useMatchRoute()
  // A pending match opens the modal immediately while the post loader runs.
  const postParams =
    matchRoute({ to: '/blog/$slug', pending: true, includeSearch: false }) ||
    matchRoute({ to: '/blog/$slug', includeSearch: false })
  const openSlug = postParams ? postParams.slug : null
  const loadedSlug = useMatch({
    from: '/_town/blog/$slug',
    shouldThrow: false,
    select: (match) => match.params.slug
  })
  const navigate = useNavigate({ from: '/' })
  // Posts opened from the island close by going back, so they do not stack history entries.
  const historyIndex = useLocation({ select: (location) => location.state.__TSR_index })
  const townHistoryIndex = useRef<number | null>(null)
  useEffect(() => {
    if (!openSlug) townHistoryIndex.current = historyIndex
  }, [openSlug, historyIndex])
  function openPost(event: MouseEvent<HTMLAnchorElement>) {
    // Safari does not focus links on click; the modal restores focus to this link.
    if (shouldOpenPostModal(event)) event.currentTarget.focus({ preventScroll: true })
  }
  function closePost() {
    const index = router.history.location.state.__TSR_index
    if (shouldClosePostByHistoryBack(townHistoryIndex.current, index)) router.history.back()
    else void navigate({ to: '/', search: {} })
  }

  return { openSlug, loaded: openSlug === loadedSlug, openPost, closePost }
}
