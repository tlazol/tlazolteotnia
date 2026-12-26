import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gaMeasurementId, getAnalyticsScripts, sendEvent } from '#/lib/analytics'

describe('Google Analytics scripts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads nothing outside production builds', () => {
    vi.stubEnv('PROD', false)
    expect(getAnalyticsScripts()).toEqual([])
  })

  it('defers the first-party bootstrap in production, which adds gtag.js after load', () => {
    vi.stubEnv('PROD', true)
    expect(getAnalyticsScripts()).toEqual([
      { src: `/gtag-init.js?id=${gaMeasurementId}&host=0rga.org`, defer: true }
    ])
  })
})

describe('sendEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function open(readyState: string, gtag?: () => void) {
    const window: { gtag?: () => void } = { gtag }
    const listeners: Array<() => void> = []
    vi.stubGlobal('window', window)
    vi.stubGlobal('document', { readyState })
    vi.stubGlobal('addEventListener', (_: string, listener: () => void) => listeners.push(listener))
    return { window, load: () => listeners.forEach((listener) => void listener()) }
  }

  it('waits for the bootstrap when the page is still loading', () => {
    const gtag = vi.fn()
    const page = open('interactive')
    sendEvent('level_start', { level_name: '1-2' })
    page.window.gtag = gtag
    page.load()
    expect(gtag.mock.calls).toEqual([['event', 'level_start', { level_name: '1-2' }]])
  })

  it('sends at once afterwards, and nothing where analytics is off', () => {
    const gtag = vi.fn()
    open('complete', gtag)
    sendEvent('level_end', { level_name: '1-2', success: false })
    expect(gtag).toHaveBeenCalledTimes(1)
    open('complete')
    expect(() => sendEvent('level_start', { level_name: '1-2' })).not.toThrow()
  })
})

describe('public/gtag-init.js', () => {
  const source = readFileSync('public/gtag-init.js', 'utf8')
  const gtagSrc = `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`

  // Just enough of a window for the bootstrap: its own URL, load and idle callbacks.
  function fakeWindow(hostname = '0rga.org', readyState = 'interactive') {
    const listeners: Array<() => void> = []
    const idle: Array<() => void> = []
    const added: Array<{ async: boolean; src: string }> = []
    const window: Record<string, unknown> = {
      URL,
      location: { hostname },
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'load') listeners.push(listener)
      },
      requestIdleCallback: (callback: () => void) => idle.push(callback)
    }
    window.window = window
    window.document = {
      readyState,
      currentScript: { src: `https://0rga.org/gtag-init.js?id=${gaMeasurementId}&host=0rga.org` },
      createElement: () => ({ async: false, src: '' }),
      head: { append: (script: { async: boolean; src: string }) => added.push(script) }
    }
    const run = () => runInNewContext(source, window)
    const load = () => {
      for (const listener of listeners.splice(0)) listener()
    }
    const goIdle = () => {
      for (const callback of idle.splice(0)) callback()
    }
    return { window, run, load, goIdle, added }
  }

  it('queues the page view at once and adds gtag.js only after load and idle', () => {
    const page = fakeWindow()
    page.run()
    const queued = (page.window.dataLayer as IArguments[]).map((args) => Array.from(args))
    expect(queued[0][0]).toBe('js')
    expect(queued[1]).toEqual(['config', gaMeasurementId])
    expect(page.added).toEqual([])
    page.load()
    expect(page.added).toEqual([])
    page.goIdle()
    expect(page.added).toEqual([{ async: true, src: gtagSrc }])
  })

  it('adds gtag.js when idle if the page has already loaded', () => {
    const page = fakeWindow('0rga.org', 'complete')
    page.run()
    page.goIdle()
    expect(page.added).toEqual([{ async: true, src: gtagSrc }])
  })

  it('configures only once even if the script runs again', () => {
    const page = fakeWindow()
    page.run()
    page.run()
    page.load()
    page.goIdle()
    expect((page.window.dataLayer as unknown[]).length).toBe(2)
    expect(page.added).toHaveLength(1)
  })

  it('does nothing away from the production host', () => {
    const page = fakeWindow('localhost')
    page.run()
    page.load()
    page.goIdle()
    expect(page.window.dataLayer).toBeUndefined()
    expect(page.added).toEqual([])
  })
})
