import { describe, expect, it } from 'vitest'
import {
  createFrameBudget,
  FRAME_STREAK,
  isSoftwareRenderer,
  LONG_FRAME,
  QUICK_FRAME
} from '../src/lib/island-frame-budget'

describe('island frame budget', () => {
  it('keeps animating while frames are quick or only now and then slow', () => {
    const budget = createFrameBudget()
    for (let i = 0; i < 100; i++) {
      expect(budget.record(i % FRAME_STREAK === 0 ? 0.4 : 0.008)).toBe(false)
    }
    expect(budget.slow).toBe(false)
  })

  it('stops animating after several long frames in a row', () => {
    const budget = createFrameBudget()
    for (let i = 1; i < FRAME_STREAK; i++) expect(budget.record(LONG_FRAME * 2)).toBe(false)
    expect(budget.record(LONG_FRAME * 2)).toBe(true)
    expect(budget.slow).toBe(true)
  })

  it('animates again after a measured slowdown and several quick frames in a row', () => {
    const budget = createFrameBudget()
    for (let i = 0; i < FRAME_STREAK; i++) budget.record(LONG_FRAME * 2)
    expect(budget.slow).toBe(true)
    budget.record(QUICK_FRAME / 2)
    budget.record(LONG_FRAME)
    for (let i = 1; i < FRAME_STREAK; i++) expect(budget.record(QUICK_FRAME / 2)).toBe(false)
    expect(budget.slow).toBe(true)
    expect(budget.record(QUICK_FRAME / 2)).toBe(true)
    expect(budget.slow).toBe(false)
  })

  it('keeps software rendering still across quick redraws', () => {
    const budget = createFrameBudget(true)
    expect(budget.slow).toBe(true)
    for (let i = 0; i <= FRAME_STREAK; i++) {
      expect(budget.record(QUICK_FRAME / 2)).toBe(false)
      expect(budget.slow).toBe(true)
    }
  })

  it('recognizes WebGL drawn without a graphics processor', () => {
    for (const name of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'Google SwiftShader',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'Microsoft Basic Render Driver'
    ]) {
      expect(isSoftwareRenderer(name)).toBe(true)
    }
    for (const name of [
      'Apple GPU',
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
      'Adreno (TM) 730',
      'Mali-G78',
      null,
      undefined
    ]) {
      expect(isSoftwareRenderer(name)).toBe(false)
    }
  })
})
