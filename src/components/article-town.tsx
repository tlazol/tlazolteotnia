import { Link, Outlet } from '@tanstack/react-router'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import { loadDisplayFont } from '#/lib/fonts'
import { gridStep, panView, stepZoom, zoomViewAt } from '#/lib/island-camera'
import type { EditOptions } from '#/lib/island-edit'
import { createIslandInput } from '#/lib/island-input'
import type { ResidentScreen } from '#/lib/island-three.client'
import { GRASS, ISLAND_COLUMNS, ISLAND_ROWS, TILE_SIZE } from '#/lib/island-world'
import { type Locale, localeRoutes, otherLocale } from '#/lib/locale'
import {
  type BubbleBounds,
  bubbleFocusY,
  maxBubbleHeight,
  placeTownBubble
} from '#/lib/town-bubble-layout'
import { PixelIcon } from './island-icons'
import { IslandToolbar, toolShortcuts } from './island-toolbar'
import { PostModal } from './post-modal'
import { ResidentWalkControls } from './resident-walk-controls'
import { SiteHeader } from './site-header'
import { TownArticleList } from './town-article-list'
import { TownBubble } from './town-bubble'
import { TownLoading } from './town-loading'
import { townText } from './town-text'
import { TranslateMark } from './translate-mark'
import { type CursorInfo, useIsland } from './use-island'
import { usePostNavigation } from './use-post-navigation'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

// The English town at /en reuses the same island; its residents open English editions in the
// same post modal, and only links and labels change.
export function ArticleTown({ locale, posts }: { locale: Locale; posts: TownPostSummary[] }) {
  const text = townText[locale]
  const other = otherLocale(locale)
  const languageLabel = other === 'en' ? 'View the island in English' : '島を日本語で見る'
  const { openSlug, loaded, closePost } = usePostNavigation(locale)
  const newestSlug = posts[0]?.slug
  const openedPost = openSlug ? posts.find((post) => post.slug === openSlug) : undefined

  const [editorOpen, setEditorOpen] = useState(false)
  const editorToggle = useRef<HTMLButtonElement>(null)
  const [options, setOptions] = useState<EditOptions>({
    tool: 'land',
    ground: GRASS,
    decor: 'tree',
    brush: 1
  })
  const [panTool, setPanTool] = useState(false)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(() => openSlug ?? null)
  const [firstPerson, setFirstPerson] = useState(false)
  const returnToMap = useRef<HTMLButtonElement>(null)
  const [cursor, setCursor] = useState<CursorInfo>(null)
  const [coarse, setCoarse] = useState(false)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const bubbleBounds = useRef<BubbleBounds>({ top: 0, bottom: 0 })
  const needsBubbleFraming = useRef(false)
  const tooltip = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const keyboardTile = useRef<{ x: number; y: number } | null>(null)
  const latestPositions = useRef<ResidentScreen[]>([])
  const pendingBubbleFocus = useRef<string | null>(null)

  const latest = useRef({
    editorOpen,
    options,
    panTool,
    spaceHeld,
    activeSlug,
    openSlug,
    firstPerson
  })
  latest.current = { editorOpen, options, panTool, spaceHeld, activeSlug, openSlug, firstPerson }

  const positionOverlay = useCallback((positions: ResidentScreen[], fromRenderer = false) => {
    latestPositions.current = positions
    const { activeSlug: active, editorOpen: currentEditorOpen, openSlug } = latest.current
    const surfaceElement = scene.surface.current
    const width = surfaceElement?.clientWidth ?? 0
    const height = surfaceElement?.clientHeight ?? 0
    for (const position of positions) {
      const button = buttons.current.get(position.slug)
      const boxWidth = Math.max(36, position.width * 0.8)
      const boxHeight = Math.max(44, position.height)
      const left = position.x - boxWidth / 2
      const top = position.y - boxHeight + 2
      const inView = left + boxWidth > 0 && top + boxHeight > 0 && left < width && top < height
      if (button) {
        button.dataset.swimming = String(position.swimming)
        button.dataset.dragging = String(position.dragging)
        button.style.width = `${boxWidth}px`
        button.style.height = `${boxHeight}px`
        // Keep the badge above the sprite, independent of the minimum hit area.
        button.style.setProperty('--resident-height', `${position.height}px`)
        button.style.transform = `translate(${left}px, ${top}px)`
        const visible = inView && !currentEditorOpen
        button.style.visibility = visible ? 'visible' : 'hidden'
        button.tabIndex = visible ? 0 : -1
      }
      if (position.slug === active && bubble.current && !openSlug) {
        const element = bubble.current
        const bounds = bubbleBounds.current
        element.style.maxHeight = `${maxBubbleHeight(bounds, position.maxHeadHeight)}px`
        const bubbleSize = { width: element.offsetWidth, height: element.offsetHeight }
        const framing = needsBubbleFraming.current
        if (framing && fromRenderer) {
          needsBubbleFraming.current = false
          scene.frameResident(
            { x: position.headX, y: position.y },
            {
              x: width / 2,
              y: bubbleFocusY(bounds, bubbleSize.height, position.y - position.headY)
            }
          )
        }
        const placement = placeTownBubble(position, bubbleSize, width, bounds)
        const anchorX = placement.above ? position.headX : position.x
        const anchorY = placement.above ? position.headY : position.y
        const speakerVisible = anchorX >= 0 && anchorX < width && anchorY >= 0 && anchorY < height
        // Keep a focused control mounted and visible while waiting for the reframed projection.
        if (framing && !speakerVisible) continue
        if (!framing && fromRenderer) element.style.removeProperty('opacity')
        element.style.transform = `translate3d(${placement.left}px, ${placement.top}px, 0)`
        element.style.setProperty('--tail-x', `${placement.tail - element.clientLeft}px`)
        element.dataset.side = placement.above ? 'above' : 'below'
        element.style.visibility = speakerVisible ? 'visible' : 'hidden'
        if (!speakerVisible && fromRenderer) {
          pendingBubbleFocus.current = null
          setActiveSlug((slug) => (slug === position.slug ? null : slug))
        }
        if (!framing && speakerVisible && pendingBubbleFocus.current === position.slug) {
          const link = element.querySelector('a')
          link?.focus({ preventScroll: true })
          if (document.activeElement === link) pendingBubbleFocus.current = null
        }
      }
    }
  }, [])

  // A visitor who arrives on an article reads it first. Start the island, with its
  // WebGL scene and live connection, only once they close the article, so it does
  // not compete with the article for the main thread while the page loads.
  const [islandActive, setIslandActive] = useState(() => !openSlug)
  useEffect(() => {
    if (!openSlug) setIslandActive(true)
  }, [openSlug])

  // The speech bubbles' titles use the display font, which only article pages load up
  // front. Fetch it once the page has loaded so the first bubble does not wait for it.
  useEffect(() => {
    if (!islandActive) return
    if (document.readyState === 'complete') {
      void loadDisplayFont()
      return
    }
    const load = () => void loadDisplayFont()
    window.addEventListener('load', load, { once: true })
    return () => window.removeEventListener('load', load)
  }, [islandActive])

  const [announcement, setAnnouncement] = useState('')
  const scene = useIsland({
    posts,
    locale,
    initialSlug: openSlug,
    backdrop: Boolean(openSlug),
    active: islandActive,
    onPositions: (positions) => positionOverlay(positions, true),
    // Spoken briefly; the island and the gauge show the result on screen.
    onOutcome: (outcome) =>
      setAnnouncement(
        outcome.status === 'applied'
          ? text.applied(outcome.result.changedCount)
          : outcome.status === 'rejected'
            ? text.rejected
            : outcome.status === 'unknown'
              ? text.checking
              : ''
      )
  })
  const { status, size, surface, canvas, renderer, view, setView, homeView, edits } = scene
  const ready = status === 'ready'
  const failed = status === 'failed'
  const loading = status === 'loading'
  const editing = editorOpen && ready
  const activePost = posts.find((post) => post.slug === activeSlug)
  const viewerSlug = ready && firstPerson && !openSlug ? activePost?.slug : undefined

  useEffect(() => {
    if (!openSlug || !ready) return
    pendingBubbleFocus.current = null
    setFirstPerson(false)
    setEditorOpen(false)
    setActiveSlug(openSlug)
    setView(homeView(openSlug, view.current.zoom))
  }, [openSlug, ready, setView, homeView, view])

  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)')
    const update = () => setCoarse(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const showCursor = useCallback((info: CursorInfo) => {
    setCursor((previous) =>
      previous?.reason === info?.reason && previous?.soft === info?.soft ? previous : info
    )
    if (tooltip.current && info) {
      tooltip.current.style.transform = `translate(${info.x + 16}px, ${info.y + 18}px)`
    }
  }, [])

  const [input] = useState(() =>
    createIslandInput({
      surface: () => scene.surface.current,
      view: () => scene.view.current,
      size: () => scene.sizeRef.current,
      setView: (next) => sceneRef.current.setView(next),
      ready: () => sceneRef.current.status === 'ready',
      firstPerson: () => latest.current.firstPerson,
      lookAround: (dx, dy) => sceneRef.current.renderer.current?.lookAround(dx, dy),
      eyeZoom: () => sceneRef.current.renderer.current?.eyeZoom ?? 1,
      setEyeZoom: (zoom) => sceneRef.current.renderer.current?.setEyeZoom(zoom),
      editing: () => latest.current.editorOpen,
      canStroke: () => !sceneRef.current.editBlocked(),
      panning: () => latest.current.panTool || latest.current.spaceHeld,
      hover: (point) => showCursor(sceneRef.current.preview(point, latest.current.options)),
      strokeStart: (point) =>
        showCursor(sceneRef.current.edits.begin(point, latest.current.options)),
      strokeMove: (point) => showCursor(sceneRef.current.edits.move(point, latest.current.options)),
      strokeEnd: (cancel) => sceneRef.current.edits.end(cancel),
      tap: (point) => {
        if (latest.current.firstPerson) {
          const scene = sceneRef.current
          const slug = scene.renderer.current?.pickResident(point)
          if (slug) {
            scene.setView(scene.homeView(slug, scene.view.current.zoom))
            setActiveSlug(slug)
          }
        } else if (!latest.current.editorOpen) setActiveSlug(null)
      },
      residentStart: (slug, point) =>
        sceneRef.current.renderer.current?.beginResidentDrag(slug, point),
      residentMove: (point) => {
        setActiveSlug(null)
        sceneRef.current.renderer.current?.moveResidentDrag(point)
      },
      residentEnd: (cancel) => sceneRef.current.renderer.current?.endResidentDrag(cancel),
      setDragging
    })
  )
  const sceneRef = useRef(scene)
  sceneRef.current = scene

  useEffect(() => {
    input.cancel()
    renderer.current?.setFirstPerson(viewerSlug ?? null)
    if (viewerSlug) returnToMap.current?.focus({ preventScroll: true })
  }, [viewerSlug, renderer, status, input])

  useEffect(() => {
    const element = surface.current
    if (!element || !ready) return
    element.addEventListener('wheel', input.wheel, { passive: false })
    const gestureEvents = ['gesturestart', 'gesturechange', 'gestureend']
    for (const type of gestureEvents)
      element.addEventListener(type, input.trackpadGesture, { passive: false })
    window.addEventListener('blur', input.cancel)
    return () => {
      element.removeEventListener('wheel', input.wheel)
      for (const type of gestureEvents) element.removeEventListener(type, input.trackpadGesture)
      window.removeEventListener('blur', input.cancel)
      input.cancel()
    }
  }, [ready, surface, input])

  useEffect(() => {
    renderer.current?.setEditing(editing)
    // Show or hide the residents' hit areas right away, not on the next frame.
    positionOverlay(latestPositions.current)
    if (!editing) {
      setCursor(null)
      keyboardTile.current = null
    }
  }, [editing, renderer, status, positionOverlay])

  useEffect(() => {
    renderer.current?.select(activeSlug)
    positionOverlay(latestPositions.current)
  }, [activeSlug, renderer, status, positionOverlay])

  useLayoutEffect(() => {
    const element = bubble.current
    const map = surface.current
    const wordmark = menuToggle.current
    const editorTab = editorToggle.current?.parentElement
    if (!element || !map || !wordmark || !editorTab || openSlug) return
    // Wait for the newly selected speaker's camera frame before revealing the preview.
    // Opacity preserves keyboard focus when returning from the article dialog.
    element.style.opacity = '0'
    const reframe = () => {
      const origin = map.getBoundingClientRect().top
      bubbleBounds.current = {
        top: wordmark.getBoundingClientRect().bottom - origin + 8,
        bottom: editorTab.getBoundingClientRect().top - origin - 8
      }
      needsBubbleFraming.current = true
      setView(view.current)
    }
    reframe()
    // Font loading and mobile safe areas can change the available room while the scene is still.
    const observer = new ResizeObserver(reframe)
    for (const node of [element, map, wordmark, editorTab])
      observer.observe(node, { box: 'border-box' })
    return () => observer.disconnect()
  }, [activeSlug, openSlug, setView, status, surface, view, viewerSlug])

  function selectResident(slug: string, viaKeyboard = false) {
    pendingBubbleFocus.current = viaKeyboard ? slug : null
    setActiveSlug((active) => (active === slug ? null : slug))
  }
  function closeBubble() {
    const slug = activeSlug
    setActiveSlug(null)
    if (slug) buttons.current.get(slug)?.focus({ preventScroll: true })
  }
  function leaveFirstPerson() {
    pendingBubbleFocus.current = activeSlug
    setFirstPerson(false)
  }
  function toggleEditor(open: boolean) {
    input.cancel()
    setEditorOpen(open)
    setPanTool(false)
    setSpaceHeld(false)
    if (open) setActiveSlug(null)
    else editorToggle.current?.focus({ preventScroll: true })
  }
  function zoomBy(direction: 1 | -1) {
    const next = stepZoom(view.current.zoom, direction)
    setView(zoomViewAt(view.current, size, next, { x: size.width / 2, y: size.height / 2 }))
  }
  function goHome() {
    setView(homeView(newestSlug))
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (openSlug || document.querySelector('dialog[open]') || isTyping(event.target)) return
      const { editorOpen: currentEditorOpen } = latest.current
      if (event.key === 'Escape') {
        input.cancel()
        if (viewerSlug) leaveFirstPerson()
        else if (activeSlug) closeBubble()
        else if (currentEditorOpen) toggleEditor(false)
        return
      }
      if (!currentEditorOpen || !ready) return
      const mod = event.metaKey || event.ctrlKey
      if (mod || event.altKey) return
      const tool = toolShortcuts[event.key]
      if (tool) {
        setPanTool(false)
        setOptions((current) => ({ ...current, tool }))
      } else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault()
        setSpaceHeld(true)
      }
    }
    function keyup(event: KeyboardEvent) {
      if (event.key === ' ') setSpaceHeld(false)
    }
    document.addEventListener('keydown', keydown)
    document.addEventListener('keyup', keyup)
    return () => {
      document.removeEventListener('keydown', keydown)
      document.removeEventListener('keyup', keyup)
    }
  })

  // Arrow keys move the map, or the edit cursor while editing; Enter applies the tool.
  function surfaceKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !ready || viewerSlug) return
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    }
    const arrow = arrows[event.key]
    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      zoomBy(1)
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      zoomBy(-1)
    } else if (event.key === 'Home' || event.key === '0') {
      event.preventDefault()
      goHome()
    } else if (arrow && !editing) {
      event.preventDefault()
      setView(panView(view.current, size, -arrow[0] * 64, -arrow[1] * 64))
    } else if (arrow && editing) {
      event.preventDefault()
      const center =
        keyboardTile.current ?? scene.pickTile({ x: size.width / 2, y: size.height / 2 })
      const step = gridStep(view.current, ...arrow)
      const next = keyboardTile.current
        ? {
            x: Math.max(0, Math.min(ISLAND_COLUMNS - 1, center.x + step.x)),
            y: Math.max(0, Math.min(ISLAND_ROWS - 1, center.y + step.y))
          }
        : center
      keyboardTile.current = next
      updateKeyboardCursor(next)
    } else if (editing && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      const tile = keyboardTile.current ?? scene.pickTile({ x: size.width / 2, y: size.height / 2 })
      keyboardTile.current = tile
      edits.applyAt(tile, options)
      updateKeyboardCursor(tile)
    }
  }
  function updateKeyboardCursor(tile: { x: number; y: number }) {
    // Keep the keyboard cursor on screen.
    const v = view.current
    const px = (tile.x + 0.5) * TILE_SIZE
    const py = (tile.y + 0.5) * TILE_SIZE
    let screen = scene.tileScreen(tile)
    if (
      screen.x < 48 ||
      screen.x > size.width - 48 ||
      screen.y < 80 ||
      screen.y > size.height - 80
    ) {
      setView({ ...v, x: px, y: py })
      screen = scene.tileScreen(tile)
    }
    showCursor(scene.preview(screen, options, tile))
  }

  const blockedReason = cursor?.reason && !cursor.soft ? cursor.reason : null

  return (
    <main
      className={`sticker-page town-page island-page${loading ? ' is-loading' : ''}${editing ? ' is-editing' : ''}`}
    >
      {/* With a post open, its title is the page's only h1; the island name steps down. */}
      {openSlug ? (
        <p className="sr-only">{text.island}</p>
      ) : (
        <h1 className="sr-only">{text.island}</h1>
      )}
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <SiteHeader revealMenu={failed} toggleRef={menuToggle} locale={locale}>
        <TownArticleList locale={locale} posts={posts} newestSlug={newestSlug} failed={failed} />
      </SiteHeader>
      {!openSlug && (
        <div className="island-top-actions">
          <Link
            className="island-language"
            to={localeRoutes[other].home}
            hrefLang={other}
            lang={other}
            aria-label={languageLabel}
            title={languageLabel}
            activeOptions={{ exact: true }}
          >
            <TranslateMark to={other} />
          </Link>
          {viewerSlug && (
            <div className="island-camera">
              <button ref={returnToMap} type="button" onClick={leaveFirstPerson}>
                <PixelIcon name="island" />
                {text.returnToMap}
              </button>
            </div>
          )}
        </div>
      )}
      <div
        ref={surface}
        className={`sticker-surface island-surface${ready ? ' is-ready' : ''}${dragging ? ' is-dragging' : ''}${panTool || spaceHeld ? ' is-pan-tool' : ''}`}
        data-tool={editing ? options.tool : undefined}
        data-first-person={viewerSlug || undefined}
        tabIndex={ready && !viewerSlug ? 0 : -1}
        role="application"
        aria-roledescription={viewerSlug ? text.residentView : text.map}
        aria-label={
          viewerSlug && activePost
            ? text.residentViewHint(activePost.title)
            : editing
              ? text.editingHint(options.tool === 'land')
              : text.mapHint
        }
        onKeyDown={surfaceKeyDown}
        onPointerDown={input.pointerDown}
        onPointerMove={input.pointerMove}
        onPointerUp={input.pointerUp}
        onPointerCancel={input.pointerCancel}
        onPointerLeave={input.pointerLeave}
        onClickCapture={(event) => {
          if (input.consumeResidentClick()) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
        onContextMenu={(event) => {
          if (ready && (editing || !(event.target as Element).closest('a, [data-island-ui]')))
            event.preventDefault()
        }}
        onBlur={() => {
          if (keyboardTile.current) {
            keyboardTile.current = null
            renderer.current?.setCursor(null)
            setCursor(null)
          }
        }}
      >
        <canvas
          ref={canvas}
          className="sticker-canvas island-canvas"
          aria-hidden="true"
          tabIndex={-1}
        />
        {islandActive && <TownLoading label={text.sailing} status={status} rower={posts[0]} />}
        {ready &&
          !viewerSlug &&
          posts.map((post) => (
            <button
              key={post.slug}
              ref={(element) => {
                if (element) buttons.current.set(post.slug, element)
                else buttons.current.delete(post.slug)
              }}
              className={`island-resident${post.slug === newestSlug ? ' is-new' : ''}`}
              type="button"
              data-resident={post.slug}
              title={text.residentHint}
              aria-label={text.resident(post.title)}
              aria-expanded={activeSlug === post.slug}
              aria-controls={activeSlug === post.slug ? 'town-bubble' : undefined}
              onClick={(event) => selectResident(post.slug, event.detail === 0)}
              onPointerEnter={() => renderer.current?.focus(post.slug)}
              onPointerLeave={(event) => {
                if (!event.currentTarget.matches(':focus-visible')) renderer.current?.focus(null)
              }}
              onFocus={(event) => {
                if (event.currentTarget.matches(':focus-visible'))
                  renderer.current?.focus(post.slug)
              }}
              onBlur={() => renderer.current?.focus(null)}
            >
              {post.slug === newestSlug && (
                <span className="island-resident__new" aria-hidden="true">
                  NEW
                </span>
              )}
            </button>
          ))}
        {ready && activePost && !editing && !viewerSlug && (
          <TownBubble
            locale={locale}
            post={activePost}
            newestSlug={newestSlug}
            bubble={bubble}
            onClose={closeBubble}
            onFirstPerson={() => setFirstPerson(true)}
          />
        )}
        {editing && !coarse && (
          <div
            ref={tooltip}
            className={`island-tooltip${blockedReason ? ' is-visible' : ''}`}
            aria-hidden="true"
          >
            {blockedReason}
          </div>
        )}
      </div>
      {!viewerSlug && (
        <div className={`island-drawer${editing ? ' is-open' : ''}`}>
          <div className="island-editor-toggle">
            <button
              ref={editorToggle}
              type="button"
              disabled={!ready}
              aria-expanded={editing}
              aria-controls="island-toolbar"
              aria-label={editing ? text.closeEditor : text.editor}
              title={editing ? text.closeEditor : text.editor}
              onClick={() => toggleEditor(!editorOpen)}
            >
              <PixelIcon name="shovel" />
              <span>{text.editor}</span>
            </button>
          </div>
          {ready && (
            <IslandToolbar
              locale={locale}
              open={editing}
              options={options}
              onOptions={setOptions}
              panTool={panTool}
              onPanTool={setPanTool}
              shared={scene.shared}
              now={() => performance.now()}
            />
          )}
        </div>
      )}
      {viewerSlug && renderer.current && (
        <ResidentWalkControls locale={locale} key={viewerSlug} renderer={renderer.current} />
      )}
      {openSlug && (
        <PostModal
          slug={openSlug}
          title={openedPost?.title ?? text.post}
          locale={locale}
          onClose={closePost}
          fallbackFocus={() => bubble.current?.querySelector('a') ?? menuToggle.current}
        >
          {loaded ? (
            <Outlet />
          ) : (
            <p className="post-modal__status" role="status">
              {text.loading}
            </p>
          )}
        </PostModal>
      )}
    </main>
  )
}
