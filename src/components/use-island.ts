import { createClientOnlyFn } from '@tanstack/react-start'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import {
  clampView,
  defaultZoom,
  frameView,
  type IslandView,
  islandSession,
  type Point,
  tileAt,
  underwater,
  viewOn,
  worldToScreen
} from '#/lib/island-camera'
import type { ConnectionState, EditOutcome, IslandConnection } from '#/lib/island-connection.client'
import { applyEdits, commandOf, type EditOptions, planBrush, tilesAlong } from '#/lib/island-edit'
import { createIslandPreview, type Stroke } from '#/lib/island-preview'
import { tileHeight } from '#/lib/island-relief'
import { getResidentDesign } from '#/lib/island-resident-design'
import {
  createResidents,
  footOf,
  type Resident,
  residentFootHeight,
  settleResidents
} from '#/lib/island-residents'
import type { IslandRenderer, ResidentScreen } from '#/lib/island-three.client'
import {
  ISLAND_CENTER,
  type IslandWorld,
  inBounds,
  layoutResidentHomes,
  TILE_SIZE
} from '#/lib/island-world'
import type { Locale } from '#/lib/locale'
import type { SceneSize } from '#/lib/scene-math'

const loadRenderer = createClientOnlyFn(() => import('#/lib/island-three.client'))
// Resolves once the browser has painted the next frame.
const afterNextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
const loadConnection = createClientOnlyFn(() => import('#/lib/island-connection.client'))

export type IslandStatus = 'loading' | 'ready' | 'failed'
export type CursorInfo = { reason: string | null; soft: boolean; x: number; y: number } | null

export function useIsland({
  posts,
  locale,
  initialSlug,
  backdrop,
  onPositions,
  onOutcome
}: {
  locale: Locale
  posts: TownPostSummary[]
  initialSlug: string | null
  backdrop: boolean
  onPositions: (positions: ResidentScreen[], view: IslandView) => void
  onOutcome?: (outcome: EditOutcome) => void
}) {
  const [rendererStatus, setRendererStatus] = useState<IslandStatus>('loading')
  const [size, setSize] = useState<SceneSize>({ width: 0, height: 0 })
  const [shared, setShared] = useState<ConnectionState | null>(null)
  // Bumped when an island first arrives (live or read-only), to start drawing.
  const [islandKey, setIslandKey] = useState(0)
  const unavailable = rendererStatus === 'failed'
  // Network failure is recoverable. Keep retrying while the reader uses
  // the list, but release the socket if the scene itself cannot run.
  const status = shared?.initialFailed && !islandKey ? 'failed' : rendererStatus
  const surface = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<IslandRenderer | null>(null)
  const island = useRef<ReturnType<typeof createIslandPreview> | null>(null)
  const stroke = useRef<Stroke | null>(null)
  const connection = useRef<IslandConnection | null>(null)
  const residents = useRef<Resident[]>([])
  const view = useRef<IslandView>({ x: 0, y: 0, zoom: 2 })
  const sizeRef = useRef(size)
  sizeRef.current = size
  const positionsCallback = useRef(onPositions)
  positionsCallback.current = onPositions
  const outcomeCallback = useRef(onOutcome)
  outcomeCallback.current = onOutcome
  const lastStrokeTile = useRef<{ x: number; y: number } | null>(null)
  // The tile an edit just finished on: its "nothing to do here" is not news.
  const settledTile = useRef<{ x: number; y: number } | null>(null)
  const asBackdrop = useRef(backdrop)
  const deferredBuild = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    asBackdrop.current = backdrop
    renderer.current?.setBackdrop(backdrop)
    if (!backdrop) {
      const resume = deferredBuild.current
      deferredBuild.current = null
      resume?.()
    }
  }, [backdrop])
  const initialTarget = useRef(initialSlug)
  const latestPosts = useRef(posts)
  latestPosts.current = posts
  // Rebuild only when the set of posts really changes, not on every loader refresh.
  const postsKey = useMemo(
    () => JSON.stringify(posts.map(({ slug, residentDesign }) => [slug, residentDesign])),
    [posts]
  )

  const applyView = useCallback((next: IslandView) => {
    view.current = next
    islandSession.view = next
    renderer.current?.setView(next, sizeRef.current)
  }, [])

  const setView = useCallback(
    (next: IslandView) => applyView(clampView(next, sizeRef.current, view.current)),
    [applyView]
  )

  const frameResident = useCallback(
    (from: Point, to: Point) =>
      applyView(frameView(view.current, sizeRef.current, to.x - from.x, to.y - from.y)),
    [applyView]
  )

  const homeView = useCallback((slug?: string | null, zoom = defaultZoom(sizeRef.current)) => {
    const target =
      residents.current.find((resident) => resident.slug === slug) ?? residents.current[0]
    const foot = target
      ? { x: target.x + target.offsetX, y: target.y + target.offsetY }
      : footOf(ISLAND_CENTER)
    const world = island.current?.drawn
    let h = 0
    if (world)
      h = target
        ? residentFootHeight(world, target)
        : tileHeight(world, ISLAND_CENTER.x, ISLAND_CENTER.y)
    const pitch = underwater(view.current) ? undefined : view.current.pitch
    return viewOn(foot, sizeRef.current, zoom, view.current.turn, h + 12, pitch)
  }, [])

  useEffect(() => {
    const element = surface.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Keep the same world point centered when the viewport changes size.
  const restoredView = useRef(islandSession.view)
  const hadSize = useRef(false)
  useEffect(() => {
    if (!size.width || !size.height) return
    if (!hadSize.current) {
      hadSize.current = true
      applyView(restoredView.current ?? homeView(initialTarget.current))
    } else setView(view.current)
  }, [size, applyView, setView, homeView])

  const redraw = useCallback((touched: Iterable<number>) => {
    if (!island.current) return
    const changed = island.current.refresh(stroke.current, touched)
    renderer.current?.updateTiles(changed)
  }, [])

  // Share the connection across post modals and resident rebuilds.
  useEffect(() => {
    if (unavailable) return
    let cancelled = false
    let disconnect: (() => void) | undefined
    // Fetch the renderer while the island itself is still on its way.
    void loadRenderer().catch(() => {
      if (!cancelled) setRendererStatus('failed')
    })
    async function connect() {
      const module = await loadConnection()
      if (cancelled) return
      const live = module.createBrowserIslandConnection({
        island: (world) => {
          if (!island.current) {
            island.current = createIslandPreview(world)
            setIslandKey((key) => key + 1)
            return
          }
          const base = island.current.confirmed
          const changed: number[] = []
          for (let i = 0; i < base.ground.length; i++)
            if (
              base.ground[i] !== world.ground[i] ||
              base.decor[i] !== world.decor[i] ||
              base.elevation[i] !== world.elevation[i]
            )
              changed.push(i)
          base.ground.set(world.ground)
          base.decor.set(world.decor)
          base.elevation.set(world.elevation)
          redraw(changed)
        },
        patch: (edits) => {
          const base = island.current?.confirmed
          if (!base) return
          applyEdits(base, edits)
          redraw(edits.map((edit) => edit.index))
        },
        state: (next) => {
          // A disconnect also ends a stroke still being drawn. It has no
          // pending request, so the connection will not report an outcome for it.
          if (next.phase === 'waiting' && stroke.current && !stroke.current.sent) {
            stroke.current = null
            lastStrokeTile.current = null
            settledTile.current = null
            redraw([])
            renderer.current?.setCursor(null)
          }
          setShared(next)
        },
        outcome: (outcome) => {
          // Answered or unknown: the stroke leaves; the confirmed island stays.
          if (stroke.current?.sent) {
            stroke.current = null
            redraw([])
          }
          outcomeCallback.current?.(outcome)
        }
      })
      connection.current = live
      setShared(live.state())
      disconnect = module.watchIslandVisibility(live, document)
      // Development only: lets browser checks compare what each visitor holds.
      if (import.meta.env.DEV) {
        const world = (target: IslandWorld | undefined) =>
          target
            ? `${Array.from(target.ground).join('')}|${Array.from(target.decor).join(',')}|${target.elevation.join(',')}`
            : null
        ;(window as unknown as Record<string, unknown>).__islandDebug = {
          confirmed: () => world(island.current?.confirmed),
          drawn: () => world(island.current?.drawn),
          state: () => live.state()
        }
      }
    }
    void connect().catch((error) => {
      if (cancelled) return
      console.error('Island connection unavailable', error)
      setRendererStatus('failed')
    })
    return () => {
      cancelled = true
      disconnect?.()
      connection.current = null
    }
  }, [redraw, unavailable])

  useEffect(() => {
    if (!islandKey || unavailable) return
    let cancelled = false
    setRendererStatus('loading')
    function fail() {
      if (cancelled) return
      cancelled = true
      renderer.current?.dispose()
      renderer.current = null
      setRendererStatus('failed')
    }
    async function build() {
      try {
        const module = await loadRenderer()
        await afterNextPaint()
        const world = island.current?.drawn
        if (cancelled || !canvas.current || !world) return
        // A reader can open a post while the module or the first paint is
        // pending. Keep applying patches, then build from the latest tiles.
        if (asBackdrop.current) {
          deferredBuild.current = build
          return
        }
        const currentPosts = latestPosts.current
        const slugs = currentPosts.map((post) => post.slug)
        residents.current = createResidents(slugs, layoutResidentHomes(slugs.length))
        settleResidents(world, residents.current)
        if (hadSize.current && !restoredView.current) setView(homeView(initialTarget.current))
        renderer.current = module.createIslandRenderer(canvas.current, {
          world,
          residents: residents.current,
          designs: new Map(currentPosts.map((post) => [post.slug, getResidentDesign(post)])),
          onFrame: (positions, nextView) => {
            view.current = nextView
            islandSession.view = nextView
            positionsCallback.current(positions, nextView)
          },
          onFailure: fail
        })
        renderer.current.setView(view.current, sizeRef.current)
        // Reveal the scene once its decoration meshes are available.
        await renderer.current.ready
        if (!cancelled) setRendererStatus('ready')
      } catch (error) {
        if (cancelled) return
        console.error('Island renderer unavailable', error)
        fail()
      }
    }
    if (asBackdrop.current) deferredBuild.current = build
    else void build()
    return () => {
      cancelled = true
      deferredBuild.current = null
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [postsKey, islandKey, setView, homeView, unavailable])

  const editBlocked = useCallback(() => {
    const live = connection.current
    if (!live || !island.current || stroke.current?.sent) return true
    return live.editBlock() !== null || !live.canSendSoon()
  }, [])

  const pickTile = useCallback(
    (point: { x: number; y: number }, tool?: EditOptions['tool']) =>
      tileAt(
        view.current,
        sizeRef.current,
        point,
        island.current?.confirmed,
        tool === 'raise' || tool === 'lower'
      ),
    []
  )
  const tileScreen = (tile: { x: number; y: number }) =>
    worldToScreen(
      view.current,
      sizeRef.current,
      { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE },
      island.current ? tileHeight(island.current.drawn, tile.x, tile.y) : 0
    )

  // Shows what the current tool would do at a screen point, and why not.
  const previewAt = useCallback(
    (
      point: { x: number; y: number } | null,
      options: EditOptions,
      chosenTile?: { x: number; y: number }
    ): CursorInfo => {
      if (!point || !island.current) {
        renderer.current?.setCursor(null)
        return null
      }
      const tile = chosenTile ?? pickTile(point, options.tool)
      const plan = planBrush(island.current.drawn, tile.x, tile.y, options, locale)
      const settled = settledTile.current
      if (settled && (settled.x !== tile.x || settled.y !== tile.y)) settledTile.current = null
      const soft = plan.soft || (settledTile.current !== null && !plan.edits.length)
      renderer.current?.setCursor({ tiles: plan.tiles, soft, center: tile })
      return { reason: plan.reason, soft, ...point }
    },
    [pickTile, locale]
  )

  // Adds the tiles under a pointer path to the stroke, up to its limit.
  const extend = useCallback(
    (tiles: Point[], options: EditOptions) => {
      if (!island.current || !stroke.current) return { reason: null, soft: false }
      const { reason, soft, added } = island.current.extend(stroke.current, tiles, options, locale)
      if (added.length) renderer.current?.updateTiles(added)
      return { reason, soft }
    },
    [locale]
  )

  const strokeTo = useCallback(
    (point: { x: number; y: number }, options: EditOptions) => {
      if (!stroke.current || stroke.current.sent || !island.current) return null
      const tile = pickTile(point, options.tool)
      // A drag can cross the horizon. Never connect a stroke to a missed pick.
      const onMap = inBounds(island.current.drawn, tile.x, tile.y)
      const path =
        onMap && lastStrokeTile.current ? tilesAlong(lastStrokeTile.current, tile).slice(1) : [tile]
      lastStrokeTile.current = onMap ? tile : null
      const { reason, soft } = extend(path, options)
      const after = planBrush(island.current.drawn, tile.x, tile.y, options, locale)
      renderer.current?.setCursor({ tiles: after.tiles, soft: true, center: tile })
      return { reason, soft, ...point }
    },
    [extend, pickTile, locale]
  )

  const startStroke = useCallback(
    (options: EditOptions) => {
      const live = connection.current
      if (!live || editBlocked()) return false
      stroke.current = {
        command: commandOf(options),
        targets: [],
        limit: live.strokeLimit(),
        sent: false
      }
      return true
    },
    [editBlocked]
  )

  // Sends the finished stroke as one batch, or drops it.
  const finish = useCallback(() => {
    const current = stroke.current
    const live = connection.current
    if (!current || current.sent) return false
    if (current.targets.length && live?.sendEdit(current.command, current.targets)) {
      current.sent = true
      return true
    }
    stroke.current = null
    redraw([])
    return false
  }, [redraw])

  const edits = {
    begin(point: { x: number; y: number }, options: EditOptions) {
      lastStrokeTile.current = null
      if (!startStroke(options)) return null
      return strokeTo(point, options)
    },
    move: strokeTo,
    end(cancel: boolean) {
      const tile = lastStrokeTile.current
      lastStrokeTile.current = null
      settledTile.current = null
      if (!stroke.current || stroke.current.sent) return
      if (cancel) {
        // Only this visitor's unsent preview goes; the confirmed island stays.
        stroke.current = null
        redraw([])
      } else if (finish()) settledTile.current = tile
    },
    // Applies the tool once at a tile, for keyboard editing.
    applyAt(tile: { x: number; y: number }, options: EditOptions) {
      const world = island.current?.drawn
      if (!world) return null
      const plan = planBrush(world, tile.x, tile.y, options, locale)
      if (!startStroke(options)) return plan
      extend([tile], options)
      finish()
      return plan
    }
  }

  return {
    status,
    size,
    shared,
    surface,
    canvas,
    renderer,
    view,
    sizeRef,
    setView,
    homeView,
    frameResident,
    pickTile,
    tileScreen,
    preview: previewAt,
    editBlocked,
    edits
  }
}
