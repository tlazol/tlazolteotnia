import { afterEach, describe, expect, it, vi } from 'vitest'
import { gaMeasurementId, getAnalyticsScripts } from '#/lib/analytics'

describe('Google Analytics scripts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads nothing outside production builds', () => {
    vi.stubEnv('PROD', false)
    expect(getAnalyticsScripts()).toEqual([])
  })

  it('loads the first-party bootstrap and gtag.js in production', () => {
    vi.stubEnv('PROD', true)
    expect(getAnalyticsScripts()).toEqual([
      { src: `/gtag-init.js?id=${gaMeasurementId}&host=0rga.org` },
      { src: `https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`, async: true }
    ])
  })
})
