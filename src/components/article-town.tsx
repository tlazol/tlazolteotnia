import { Link } from '@tanstack/react-router'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import { loadTextFonts } from '#/lib/fonts'
import {
  DEFAULT_PITCH,
  gridStep,
  panView,
  stepZoom,
  underwater,
  zoomViewAt
} from '#/lib/island-camera'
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
import {
  positionResidentButton,
  type ResidentButtonState,
  ResidentButtons
} from './resident-buttons'
import { ResidentWalkControls } from './resident-walk-controls'
import { SiteHeader } from './site-header'
import { TownBubble } from './town-bubble'
import { TownLoading } from './town-loading'
import { townText } from './town-text'
import { TranslateMark } from './translate-mark'
import { type CursorInfo, useIsland } from './use-island'

const now = () => performance.now()

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

// The English town at /en reuses the same island; its residents open English editions in the
// same post modal, and only links and labels change.
export function ArticleTown({
  locale,
  posts,
  openSlug,
  initialSlug,
  children
}: {
  locale: Locale
  posts: TownPostSummary[]
  openSlug: string | null
  initialSlug: string | null
  children: ReactNode
}) {
  const text = townText[locale]
  const other = otherLocale(locale)
  const languageLabel = other === 'en' ? 'View the island in English' : '島を日本語で見る'
  const newestSlug = posts[0]?.slug

  const [editorOpen, setEditorOpen] = useState(false)
  // An offscreen toolbar still downloads fonts. Mount on first use, then keep
  // it mounted for the slide-out animation.
  const [editorUsed, setEditorUsed] = useState(false)
  const editorToggle = useRef<HTMLButtonElement>(null)
  const [options, setOptions] = useState<EditOptions>({
    tool: 'land',
    ground: GRASS,
    decor: 'tree',
    brush: 1
  })
  const [{ panTool, panning }, setPanState] = useState({ panTool: false, panning: false })
  const [dragging, setDragging] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(initialSlug)
  const [firstPerson, setFirstPerson] = useState(false)
  const returnToMap = useRef<HTMLButtonElement>(null)
  const [cursor, setCursor] = useState<CursorInfo>(null)
  const [coarse, setCoarse] = useState(false)
  const menuToggle = useRef<HTMLElement>(null)
  const menuOpen = () => menuToggle.current?.closest('details')?.open
  const bubble = useRef<HTMLDivElement>(null)
  const bubbleBounds = useRef<BubbleBounds>({ top: 0, bottom: 0 })
  const bubbleSize = useRef<{
    width: number
    height: number
    border: number
    maxHeight: number
  } | null>(null)
  const needsBubbleFraming = useRef(false)
  const tooltip = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, ResidentButtonState>())
  const latestPositions = useRef<ResidentScreen[]>([])
  const pendingBubbleFocus = useRef<string | null>(initialSlug)

  const latest = useRef({
    editorOpen,
    options,
    activeSlug,
    openSlug,
    firstPerson
  })
  latest.current = { editorOpen, options, activeSlug, openSlug, firstPerson }

  const positionOverlay = useCallback((positions: ResidentScreen[], fromRenderer = false) => {
    latestPositions.current = positions
    const { activeSlug: active, editorOpen: currentEditorOpen, openSlug } = latest.current
    const viewport = scene.sizeRef.current
    // The surface observer already supplies the size used for projection.
    // Measure the bubble before moving hit areas and only when its size can change.
    const element = bubble.current
    const position =
      element && active && !openSlug && positions.find((item) => item.slug === active)
    if (position && element) {
      const { width, height } = viewport
      const bounds = bubbleBounds.current
      const maxHeight = maxBubbleHeight(bounds, position.maxHeadHeight)
      if (maxHeight !== bubbleSize.current?.maxHeight) {
        element.style.maxHeight = `${maxHeight}px`
        bubbleSize.current = {
          width: element.offsetWidth,
          height: element.offsetHeight,
          border: element.clientLeft,
          maxHeight
        }
      }
      const size = bubbleSize.current
      const framing = needsBubbleFraming.current
      if (framing && fromRenderer) {
        needsBubbleFraming.current = false
        scene.frameResident(
          { x: position.headX, y: position.y },
          {
            x: width / 2,
            y: bubbleFocusY(bounds, size.height, position.y - position.headY)
          }
        )
      }
      const placement = placeTownBubble(position, size, width, bounds)
      const anchorX = placement.above ? position.headX : position.x
      const anchorY = placement.above ? position.headY : position.y
      const speakerVisible = anchorX >= 0 && anchorX < width && anchorY >= 0 && anchorY < height
      // Keep a focused control mounted and visible while waiting for the reframed projection.
      if (!framing || speakerVisible) {
        if (!framing && fromRenderer && element.style.opacity)
          element.style.removeProperty('opacity')
        element.style.transform = `translate3d(${placement.left}px, ${placement.top}px, 0)`
        element.style.setProperty('--tail-x', `${placement.tail - size.border}px`)
        const side = placement.above ? 'above' : 'below'
        if (element.dataset.side !== side) element.dataset.side = side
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
    const hideResidents = currentEditorOpen || underwater(scene.view.current)
    for (const position of positions) {
      const button = buttons.current.get(position.slug)
      if (button) positionResidentButton(button, position, viewport, hideResidents)
    }
  }, [])

  const [announcement, setAnnouncement] = useState('')
  const scene = useIsland({
    posts,
    locale,
    initialSlug,
    backdrop: Boolean(openSlug),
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
    if (activePost) void loadTextFonts()
  }, [activePost])

  // A post opened from the loading screen may close before the first frame.
  const pendingResident = useRef<string | null>(null)
  useEffect(() => {
    if (openSlug) pendingResident.current = openSlug
    const slug = pendingResident.current
    if (!slug || !ready) return
    pendingResident.current = null
    pendingBubbleFocus.current = null
    setFirstPerson(false)
    setEditorOpen(false)
    setActiveSlug(slug)
    setView(homeView(slug, view.current.zoom))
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
      setView: (next) => {
        if (underwater(next) && latest.current.activeSlug) setActiveSlug(null)
        sceneRef.current.setView(next)
      },
      ready: () => sceneRef.current.status === 'ready',
      firstPerson: () => latest.current.firstPerson,
      lookAround: (dx, dy) => sceneRef.current.renderer.current?.lookAround(dx, dy),
      eyeZoom: () => sceneRef.current.renderer.current?.eyeZoom ?? 1,
      setEyeZoom: (zoom) => sceneRef.current.renderer.current?.setEyeZoom(zoom),
      editing: () => latest.current.editorOpen && !latest.current.openSlug,
      canStroke: () => !menuOpen() && !sceneRef.current.editBlocked(),
      setPanState,
      pickTile: (point) => sceneRef.current.pickTile(point, latest.current.options.tool),
      hover: (point, tile) =>
        showCursor(sceneRef.current.preview(point, latest.current.options, tile)),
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
  const chooseOptions = useCallback(
    (next: EditOptions) => {
      // Never send the command from a previous tool with a new preview.
      input.cancelStroke()
      setOptions(next)
    },
    [input]
  )
  useEffect(() => {
    const tile = input.cursorTile
    if (tile) showCursor(sceneRef.current.preview(sceneRef.current.tileScreen(tile), options, tile))
  }, [input, options, showCursor])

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
    function visibility() {
      if (document.hidden) input.cancel()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      element.removeEventListener('wheel', input.wheel)
      for (const type of gestureEvents) element.removeEventListener(type, input.trackpadGesture)
      window.removeEventListener('blur', input.cancel)
      document.removeEventListener('visibilitychange', visibility)
      input.cancel()
    }
  }, [ready, surface, input])

  useEffect(() => {
    renderer.current?.setEditing(editing)
    // Show or hide the residents' hit areas right away, not on the next frame.
    positionOverlay(latestPositions.current)
    if (!editing) {
      input.cancel()
      input.setPanTool(false)
    }
  }, [editing, renderer, status, positionOverlay, input])

  useEffect(() => {
    renderer.current?.select(activeSlug)
    if (!activeSlug && view.current.frameY) setView({ ...view.current, frameY: 0 })
    positionOverlay(latestPositions.current)
  }, [activeSlug, renderer, status, positionOverlay, view, setView])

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
      bubbleSize.current = null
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

  const selectResident = useCallback((slug: string, viaKeyboard: boolean) => {
    pendingBubbleFocus.current = viaKeyboard ? slug : null
    setActiveSlug((active) => (active === slug ? null : slug))
  }, [])
  function closeBubble() {
    const slug = activeSlug
    setActiveSlug(null)
    if (slug) buttons.current.get(slug)?.element.focus({ preventScroll: true })
  }
  function leaveFirstPerson() {
    pendingBubbleFocus.current = activeSlug
    setFirstPerson(false)
  }
  function toggleEditor(open: boolean) {
    input.cancel()
    setEditorOpen(open)
    if (open) {
      if (underwater(view.current)) setView({ ...view.current, pitch: DEFAULT_PITCH })
      setEditorUsed(true)
      setActiveSlug(null)
    } else editorToggle.current?.focus({ preventScroll: true })
  }
  function zoomBy(direction: 1 | -1) {
    const next = stepZoom(view.current.zoom, direction)
    if (editing) input.hover(null)
    setView(zoomViewAt(view.current, size, next, { x: size.width / 2, y: size.height / 2 }))
  }
  function goHome() {
    if (editing) input.hover(null)
    setView(homeView(newestSlug))
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.isComposing ||
        event.defaultPrevented ||
        menuOpen() ||
        openSlug ||
        document.querySelector('dialog[open]') ||
        isTyping(event.target)
      )
        return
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
        input.setPanTool(false)
        if (tool !== latest.current.options.tool) chooseOptions({ ...latest.current.options, tool })
      } else if (event.key === ' ') {
        const onControl =
          event.target instanceof Element && !!event.target.closest('button, summary')
        input.spaceDown(event, onControl)
      }
    }
    function keyup(event: KeyboardEvent) {
      if (event.key === ' ') input.spaceUp(event)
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
    if (event.target !== event.currentTarget || !ready || viewerSlug || !input.idle || menuOpen())
      return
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
    } else if (arrow && (!editing || panning)) {
      event.preventDefault()
      setView(panView(view.current, size, -arrow[0] * 64, -arrow[1] * 64))
    } else if (arrow && editing) {
      event.preventDefault()
      const center = input.cursorTile
      const step = gridStep(view.current, ...arrow)
      const next = center
        ? {
            x: Math.max(0, Math.min(ISLAND_COLUMNS - 1, center.x + step.x)),
            y: Math.max(0, Math.min(ISLAND_ROWS - 1, center.y + step.y))
          }
        : scene.pickTile({ x: size.width / 2, y: size.height / 2 }, options.tool)
      updateKeyboardCursor(next)
    } else if (input.canApplyKey(event.nativeEvent)) {
      event.preventDefault()
      // Without a visible cursor the first press selects the center.
      const tile = input.cursorTile
      if (tile) edits.applyAt(tile, options)
      updateKeyboardCursor(
        tile ?? scene.pickTile({ x: size.width / 2, y: size.height / 2 }, options.tool)
      )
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
    input.hover(screen, tile)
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
      <SiteHeader posts={posts} revealMenu={failed} toggleRef={menuToggle} locale={locale} />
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
        className={`sticker-surface island-surface${ready ? ' is-ready' : ''}${dragging ? ' is-dragging' : ''}${panning ? ' is-pan-tool' : ''}`}
        data-tool={editing && !panning ? options.tool : undefined}
        data-first-person={viewerSlug || undefined}
        tabIndex={ready && !viewerSlug ? 0 : -1}
        role="application"
        aria-roledescription={ready ? (viewerSlug ? text.residentView : text.map) : undefined}
        aria-label={
          !ready
            ? text.island
            : viewerSlug && activePost
              ? text.residentViewHint(activePost.title)
              : panning
                ? text.panHint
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
        onBlur={(event) => {
          if (editing && event.target === event.currentTarget) input.cancel()
        }}
      >
        <canvas
          ref={canvas}
          className="sticker-canvas island-canvas"
          aria-hidden="true"
          tabIndex={-1}
        />
        <TownLoading label={text.sailing} status={status} locale={locale} />
        {ready && !viewerSlug && (
          <ResidentButtons
            posts={posts}
            activeSlug={activeSlug}
            locale={locale}
            buttons={buttons}
            renderer={renderer}
            onSelect={selectResident}
          />
        )}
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
      {!viewerSlug && !failed && (
        <div className={`island-drawer${editing ? ' is-open' : ''}`}>
          <div className="island-editor-toggle">
            <button
              ref={editorToggle}
              type="button"
              disabled={!ready}
              aria-expanded={editing}
              aria-controls={ready && editorUsed ? 'island-toolbar' : undefined}
              aria-label={editing ? text.closeEditor : text.editor}
              title={editing ? text.closeEditor : text.editor}
              onClick={() => toggleEditor(!editorOpen)}
            >
              <PixelIcon name="shovel" />
              <span>{text.editor}</span>
            </button>
          </div>
          {ready && editorUsed && (
            <IslandToolbar
              locale={locale}
              open={editing}
              options={options}
              onOptions={chooseOptions}
              panTool={panTool}
              onPanTool={input.setPanTool}
              shared={scene.shared}
              now={now}
            />
          )}
        </div>
      )}
      {viewerSlug && renderer.current && (
        <ResidentWalkControls locale={locale} key={viewerSlug} renderer={renderer.current} />
      )}
      {children}
    </main>
  )
}
