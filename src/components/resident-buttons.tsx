import { memo, type RefObject, useCallback } from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import type { IslandRenderer, ResidentScreen } from '#/lib/island-three.client'
import type { Locale } from '#/lib/locale'
import type { SceneSize } from '#/lib/scene-math'
import { townText } from './town-text'

export type ResidentButtonState = {
  element: HTMLButtonElement
  visible?: boolean
  swimming?: boolean
  dragging?: boolean
  width?: number
  height?: number
  left?: number
  top?: number
}

// The renderer projects every resident, even those outside the camera. Keep
// just the last values actually applied to each button, independent of pose.
export function positionResidentButton(
  state: ResidentButtonState,
  position: ResidentScreen,
  viewport: SceneSize,
  editing: boolean
) {
  const { element } = state
  if (state.swimming !== position.swimming) {
    state.swimming = position.swimming
    element.dataset.swimming = String(position.swimming)
  }
  if (state.dragging !== position.dragging) {
    state.dragging = position.dragging
    element.dataset.dragging = String(position.dragging)
  }

  const width = Math.max(36, position.width * 0.8)
  const height = Math.max(44, position.height)
  const left = position.x - width / 2
  const top = position.y - height + 2
  const visible =
    !editing &&
    left + width > 0 &&
    top + height > 0 &&
    left < viewport.width &&
    top < viewport.height
  if (state.visible !== visible) {
    state.visible = visible
    element.style.visibility = visible ? 'visible' : 'hidden'
    element.tabIndex = visible ? 0 : -1
  }
  if (!visible) return

  if (state.width !== width) {
    state.width = width
    element.style.width = `${width}px`
  }
  if (state.height !== position.height) {
    state.height = position.height
    element.style.height = `${height}px`
    // Keep the badge above the sprite, independent of the minimum hit area.
    element.style.setProperty('--resident-height', `${position.height}px`)
  }
  if (state.left !== left || state.top !== top) {
    state.left = left
    state.top = top
    element.style.transform = `translate(${left}px, ${top}px)`
  }
}

type Controls = {
  locale: Locale
  buttons: RefObject<Map<string, ResidentButtonState>>
  renderer: RefObject<IslandRenderer | null>
  onSelect: (slug: string, viaKeyboard: boolean) => void
}

const ResidentButton = memo(function ResidentButton({
  locale,
  post,
  newest,
  active,
  buttons,
  renderer,
  onSelect
}: Controls & { post: TownPostSummary; newest: boolean; active: boolean }) {
  const { slug } = post
  const text = townText[locale]
  const register = useCallback(
    (element: HTMLButtonElement | null) => {
      if (element) buttons.current.set(slug, { element })
      else buttons.current.delete(slug)
    },
    [buttons, slug]
  )
  return (
    <button
      ref={register}
      className={`island-resident${newest ? ' is-new' : ''}`}
      type="button"
      data-resident={slug}
      title={text.residentHint}
      aria-label={text.resident(post.title)}
      aria-expanded={active}
      aria-controls={active ? 'town-bubble' : undefined}
      onClick={(event) => onSelect(slug, event.detail === 0)}
      onPointerEnter={() => renderer.current?.focus(slug)}
      onPointerLeave={(event) => {
        if (!event.currentTarget.matches(':focus-visible')) renderer.current?.focus(null)
      }}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) renderer.current?.focus(slug)
      }}
      onBlur={() => renderer.current?.focus(null)}
    >
      {newest && (
        <span className="island-resident__new" aria-hidden="true">
          NEW
        </span>
      )}
    </button>
  )
})

export const ResidentButtons = memo(function ResidentButtons({
  posts,
  activeSlug,
  ...controls
}: Controls & { posts: TownPostSummary[]; activeSlug: string | null }) {
  return posts.map((post, index) => (
    <ResidentButton
      key={post.slug}
      post={post}
      newest={index === 0}
      active={activeSlug === post.slug}
      {...controls}
    />
  ))
})
