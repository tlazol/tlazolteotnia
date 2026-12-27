import { afterEach, describe, expect, it, vi } from 'vitest'
import { simulate } from '#/lib/buff-de-buff/engine'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import { viewForHash } from '#/lib/buff-de-buff/navigation'
import { randomFrom, shuffled } from '#/lib/buff-de-buff/random'
import { emptySave } from '#/lib/buff-de-buff/save'
import {
  BATTLES,
  borrowedBattle,
  encounters,
  newTrek,
  readTrek,
  recruit,
  recruits,
  relicOffers,
  relics,
  settle,
  type Trek,
  takeRelic,
  trekStage,
  trekStep,
  writeTrek
} from '#/lib/buff-de-buff/trek'
import { getUnit } from '#/lib/buff-de-buff/units'

/** Choose the first of every offer until the next fight. */
function toFight(start: Trek) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'recruit') trek = recruit(trek, recruits(trek)[0])
    else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[0])
    else return trek
  }
}

function runTo(won: number, seed = 1) {
  let trek = toFight(newTrek(seed))
  while (trek.won < won) trek = toFight(settle(trek, true))
  return trek
}

describe('buff-de-buff trek', () => {
  it('adds one ally before each battle and a relic after every third win', () => {
    const steps: string[] = []
    let trek = newTrek(1)
    for (;;) {
      const step = trekStep(trek)
      steps.push(step)
      if (step === 'recruit') trek = recruit(trek, recruits(trek)[0])
      else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[0])
      else if (step === 'fight') trek = settle(trek, true)
      else break
    }
    const battle = ['recruit', 'fight']
    const three = [...battle, ...battle, ...battle, 'relic']
    expect(steps).toEqual([...three, ...three, ...three, ...battle, 'cleared'])
    expect(trek.party).toHaveLength(3 + BATTLES)
    expect(new Set(trek.party).size).toBe(trek.party.length)
    expect(trek.relics).toHaveLength(3)
  })

  it('offers five strangers, and the same ones however often it is asked', () => {
    for (let seed = 0; seed < 50; seed++) {
      const trek = newTrek(seed)
      const offers = recruits(trek)
      expect(new Set(offers).size).toBe(5)
      expect(offers.some((id) => trek.party.includes(id))).toBe(false)
      expect(recruits({ ...trek })).toEqual(offers)
    }
    expect(recruits(newTrek(1))).not.toEqual(recruits(newTrek(2)))
  })

  it('puts out one light for each loss and ends when none is left to put out', () => {
    let trek = runTo(0)
    for (let losses = 1; losses <= 3; losses++) {
      trek = settle(trek, false)
      expect(trekStep(trek)).toBe('fight')
    }
    expect(trek.lights).toBe(0)
    expect(trekStep(settle(trek, false))).toBe('lost')
  })

  it('sends out everyone until there are more than ten, then leaves the rest on the bench', () => {
    for (let won = 0; won < BATTLES; won++) {
      const trek = runTo(won)
      const stage = trekStage(trek)
      expect(stage.pool).toHaveLength(4 + won)
      expect(stage.pick).toBe(Math.min(10, 4 + won))
      expect(trek.order).toHaveLength(stage.pick)
    }
  })

  it('gives the party the effects of its relics from the first turn', () => {
    const trek = { ...runTo(0), relics: [] }
    const plain = trekStage(trek).battle
    for (const relic of relics) {
      const { battle } = trekStage(takeRelic(trek, relic))
      expect(battle.hp - plain.hp).toBe(relic.hp ?? 0)
      expect(battle.start).toEqual(relic.start ?? {})
      expect(relic.start || relic.hp || relic.lights).toBeTruthy()
    }
    const line = ['warrior', 'priest', 'wizard'].map(getUnit)
    const ring = trekStage({ ...trek, relics: ['ring'] }).battle
    expect(simulate(ring, line).dealt - simulate(plain, line).dealt).toBe(2)
  })

  it('shows the same enemy while recruiting as in the battle, whatever the party', () => {
    for (let won = 0; won < BATTLES; won++) {
      const trek = { ...runTo(won), relics: [] }
      const before = { ...trek, party: trek.party.slice(0, -1) }
      expect(trekStep(before)).not.toBe('fight')
      expect(trekStage(before).battle).toEqual(trekStage(trek).battle)
    }
  })

  // The first of every offer, taken blindly. The very first battle must be winnable even then.
  it.each(
    encounters.flatMap((options, won) =>
      Object.entries(options).map(([stage, hp]) => ({ won, stage, hp }))
    )
  )('lets most parties beat the enemy of $stage after $won wins', ({ won, stage, hp }) => {
    const random = randomFrom(9)
    const { forms } = borrowedBattle(stage, hp)
    let beaten = 0
    for (let seed = 0; seed < 12; seed++) {
      const { battle, pool, pick } = trekStage(runTo(won, seed))
      const wins = () =>
        simulate({ ...battle, forms }, shuffled(pool, pick, random).map(getUnit)).won
      if (Array.from({ length: 400 }, wins).includes(true)) beaten++
    }
    expect(beaten).toBeGreaterThanOrEqual(won ? 8 : 12)
  })

  it('has a face for every enemy', () => {
    for (let seed = 0; seed < 30; seed++)
      for (let won = 0; won < BATTLES; won++)
        for (const { art } of trekStage(runTo(won, seed)).battle.forms)
          expect(foeFaces[art]).toBeDefined()
  })
})

describe('buff-de-buff trek save', () => {
  afterEach(() => vi.unstubAllGlobals())

  function stubStorage(value?: unknown) {
    const store = new Map<string, string>()
    if (value !== undefined) store.set('buff-de-buff-trek', JSON.stringify(value))
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: store.set.bind(store)
    })
    return store
  }

  it('resumes at every step, without touching the record of the stages', () => {
    const store = stubStorage()
    for (const trek of [newTrek(5), runTo(0), settle(runTo(2), true), runTo(9)]) {
      writeTrek(trek)
      expect(readTrek()).toEqual(trek)
    }
    expect([...store.keys()]).toEqual(['buff-de-buff-trek'])
  })

  it('does not resume a run that has ended', () => {
    stubStorage()
    writeTrek(settle(runTo(9), true))
    expect(readTrek()).toBeUndefined()
    writeTrek({ ...runTo(4), lights: -1 })
    expect(readTrek()).toBeUndefined()
  })

  it.each([
    null,
    3,
    {},
    { ...runTo(2), won: -1 },
    { ...runTo(2), won: 1.5 },
    { ...runTo(2), party: ['warrior'] },
    { ...runTo(2), party: null },
    { ...runTo(2), relics: ['ring', 'cup'] }
  ])('starts over from a broken record: %j', (value) => {
    stubStorage(value)
    expect(readTrek()).toBeUndefined()
  })

  it('puts everyone back in line when the stored order does not fit the party', () => {
    const trek = runTo(2)
    stubStorage({ ...trek, order: ['warrior', 'warrior', 'nobody'] })
    expect(readTrek()?.order).toEqual(trek.party)
  })
})

it('opens the trek from its link', () => {
  expect(viewForHash('#trek', emptySave)).toEqual({ at: 'trek', chapter: 0 })
})
