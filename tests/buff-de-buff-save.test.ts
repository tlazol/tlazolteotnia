import { afterEach, describe, expect, it, vi } from 'vitest'
import { viewForHash } from '#/lib/buff-de-buff/navigation'
import {
  applySaveChange,
  emptySave,
  encodeLine,
  readSave,
  writeSave
} from '#/lib/buff-de-buff/save'
import { stages } from '#/lib/buff-de-buff/stages'

describe('buff-de-buff browser save', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('merges late results with newer settings and keeps the best time for each stage', () => {
    const first = applySaveChange(emptySave, { stage: '1-1', turns: 3 })
    const edit = applySaveChange(first, { stage: '1-2', order: ['warrior'] })
    const faster = applySaveChange(edit, { speed: 4 })
    const saved = applySaveChange(faster, { stage: '1-2', turns: 4 })
    expect(applySaveChange(saved, { stage: '1-2', turns: 5 })).toBe(saved)
    expect(applySaveChange(saved, { stage: '1-2', turns: 4 })).toBe(saved)
    expect(applySaveChange(saved, { stage: '1-2', turns: 3 })).toEqual({
      best: { '1-1': 3, '1-2': 3 },
      orders: { '1-2': ['warrior'] },
      speed: 4,
      sound: false
    })
    expect(first).toEqual({ ...emptySave, best: { '1-1': 3 } })
  })

  it('keeps the storage key and format, including records for other versions of the game', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: store.get.bind(store),
      setItem: store.set.bind(store)
    })
    const save = {
      best: { '1-1': 3, '9-1': 10 },
      orders: { '1-1': ['priest', 'wizard', 'warrior'], '9-1': ['unknown'] },
      speed: 4,
      sound: true
    }
    writeSave(save)
    expect(store.get('buff-de-buff')).toBe(JSON.stringify(save))
    expect(readSave()).toEqual(save)
  })

  it('keeps valid entries without letting corrupt scores unlock stages', () => {
    const raw = JSON.stringify({
      best: { '1-1': 3, '1-2': '4', '1-3': -2, '1-4': {}, '1-5': 0, '1-6': 2.5 },
      orders: { '1-1': ['wizard', 5, 'priest', null, 'warrior'], '1-2': false },
      speed: -1,
      sound: 'false'
    })
    vi.stubGlobal('localStorage', { getItem: () => raw })
    expect(readSave()).toEqual({
      ...emptySave,
      best: { '1-1': 3 },
      orders: { '1-1': ['wizard', 'priest', 'warrior'] }
    })
  })

  it.each([null, 'null', '{', '[]', '{"best":[1],"orders":"invalid"}'])(
    'starts safely when the stored value is %j',
    (raw) => {
      vi.stubGlobal('localStorage', { getItem: () => raw })
      expect(readSave()).toEqual(emptySave)
    }
  )

  it('keeps the game playable when storage access is denied or full', () => {
    const denied = () => {
      throw new Error('Storage unavailable')
    }
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
    expect(readSave()).toEqual(emptySave)
    expect(() => writeSave(emptySave)).not.toThrow()
  })
})

describe('buff-de-buff navigation', () => {
  it('keeps the last chapter across the codex and lobby, but directs locked links to the next chapter to clear', () => {
    const best = Object.fromEntries(
      stages.filter((s) => s.chapter === 0).map((s) => [s.id, s.best])
    )
    const save = { ...emptySave, best }
    expect(viewForHash('#stages', save)).toEqual({ at: 'stages', chapter: 1 })
    const replay = viewForHash('#1-1', save)
    expect(replay.chapter).toBe(0)
    const codex = viewForHash('#codex', save, replay.chapter)
    expect(codex).toEqual({ at: 'codex', chapter: 0 })
    const lobby = viewForHash('', save, codex.chapter)
    expect(lobby).toEqual({ at: 'lobby', chapter: 0 })
    expect(viewForHash('#stages', save, lobby.chapter)).toEqual({ at: 'stages', chapter: 0 })
    expect(viewForHash('#5-1.0001', save, lobby.chapter)).toEqual({
      at: 'stages',
      chapter: 1,
      locked: '5-1'
    })
    expect(viewForHash('#9-9', save)).toEqual({ at: 'lobby', chapter: 1 })
  })

  it('tries the shared order, the saved order and the default in that order for fixed rosters', () => {
    const saved = ['wizard', 'priest', 'warrior']
    const save = { ...emptySave, orders: { '1-1': ['monk', 'wizard', ...saved] } }
    const shared = ['priest', 'wizard', 'warrior']
    const hash = `#${encodeLine('1-1', ['monk', ...shared])}`
    expect(viewForHash(hash, save)).toMatchObject({ at: 'stage', order: shared })
    expect(viewForHash('#1-1.00', save)).toMatchObject({ at: 'stage', order: saved })
    expect(viewForHash('#1-1.00', emptySave)).toMatchObject({ at: 'stage', order: stages[0].first })
  })

  it('distinguishes a link to the opening lineup from an edited session on the same stage', () => {
    const { id, first } = stages[0]
    const shared = `#${encodeLine(id, first)}`
    const edited = { ...emptySave, orders: { [id]: [...first].reverse() } }
    expect(viewForHash(`#${id}`, emptySave)).toMatchObject({ hash: `#${id}`, order: first })
    expect(viewForHash(shared, edited)).toMatchObject({ hash: shared, order: first })
    expect(viewForHash(`#${id}`, edited)).toMatchObject({ order: edited.orders[id] })
  })

  it('allows shorter orders and limits the number of unique members on stages with a bench', () => {
    const save = { ...emptySave, best: { '3-1': 4 } }
    const link = (order: string[]) => viewForHash(`#${encodeLine('3-1', order)}`, save)
    expect(link(['monk'])).toMatchObject({ at: 'stage', order: ['monk'] })
    expect(link(['monk', 'monk', 'warrior', 'mentor', 'wizard', 'sage'])).toMatchObject({
      at: 'stage',
      order: ['monk', 'warrior', 'mentor', 'wizard']
    })
  })
})
