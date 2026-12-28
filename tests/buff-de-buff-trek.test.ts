import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  attacks,
  type Battle,
  type EnemyAct,
  FOE,
  type Op,
  type Skill,
  type StatusAmounts,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import { viewForHash } from '#/lib/buff-de-buff/navigation'
import { randomFrom, shuffled } from '#/lib/buff-de-buff/random'
import { emptySave } from '#/lib/buff-de-buff/save'
import { stages } from '#/lib/buff-de-buff/stages'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import {
  ASPIRANTS,
  aspirants,
  BATTLES,
  borrowedFoe,
  FOUNDERS,
  hold,
  maxHp,
  muster,
  newTrek,
  packs,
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
import { getUnit, hit, roles } from '#/lib/buff-de-buff/units'

const win = (trek: Trek) => settle(trek, { won: true, hp: maxHp(trek) })
const lose = (trek: Trek) => settle(trek, { won: false, hp: 0 })

/** Five without a thought. */
const anyFive = (trek: Trek) => shuffled(aspirants(trek), FOUNDERS, randomFrom(trek.seed))

/** Choose the first of every offer until the next fight. */
function toFight(start: Trek) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'muster') trek = muster(trek, anyFive(trek))
    else if (step === 'recruit') trek = recruit(trek, recruits(trek)[0])
    else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[0])
    else return trek
  }
}

function runTo(won: number, seed = 1) {
  let trek = toFight(newTrek(seed))
  while (trek.won < won) trek = toFight(win(trek))
  return trek
}

describe('buff-de-buff trek', () => {
  it('sets out with five and adds one ally after each battle, a relic after every third win', () => {
    const steps: string[] = []
    let trek = newTrek(1)
    for (;;) {
      const step = trekStep(trek)
      steps.push(step)
      if (step === 'muster') trek = muster(trek, anyFive(trek))
      else if (step === 'recruit') trek = recruit(trek, recruits(trek)[0])
      else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[0])
      else if (step === 'fight') trek = win(trek)
      else break
    }
    const next = ['recruit', 'fight']
    const three = ['relic', ...next, ...next, ...next]
    expect(steps).toEqual([
      'muster',
      'fight',
      ...next,
      ...next,
      ...three,
      ...three,
      'relic',
      ...next,
      'cleared'
    ])
    expect(trek.party).toHaveLength(5 + BATTLES - 1)
    expect(new Set(trek.party).size).toBe(trek.party.length)
    expect(trek.relics).toHaveLength(3)
  })

  it('offers five strangers with five different roles', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 50; seed++) {
      for (const won of [0, 4, 9]) {
        const trek = runTo(won, seed)
        const offered = recruits(trek).map((id) => getUnit(id).role)
        expect(new Set(offered).size).toBe(5)
        for (const role of offered) seen.add(role)
      }
    }
    expect(seen.size).toBe(Object.keys(roles).length)
  })

  it('carries wounds to the next battle and recovers after a loss', () => {
    const trek = runTo(0)
    const { hp } = trekStage(trek).battle
    const next = toFight(settle(trek, { won: true, hp: hp - 10 }))
    expect(trekStage(next).battle).toMatchObject({ hp: maxHp(next), hurt: 10 })
    expect(maxHp(next)).toBeGreaterThan(hp)
    const last = simulate(trekStage(next).battle, [])
    expect(last.hp).toBe(maxHp(next) - 10)
    expect(lose(next).hurt).toBe(0)
  })

  it('offers the same strangers however often it is asked', () => {
    for (let seed = 0; seed < 50; seed++) {
      const trek = runTo(0, seed)
      const offers = recruits(trek)
      expect(new Set(offers).size).toBe(5)
      expect(offers.some((id) => trek.party.includes(id))).toBe(false)
      expect(recruits({ ...trek })).toEqual(offers)
    }
    expect(recruits(runTo(0, 1))).not.toEqual(recruits(runTo(0, 2)))
  })

  it('puts out one light for each loss and ends when none is left to put out', () => {
    let trek = runTo(0)
    for (let losses = 1; losses <= 3; losses++) {
      trek = lose(trek)
      expect(trekStep(trek)).toBe('recruit')
      trek = toFight(trek)
    }
    expect(trek.lights).toBe(0)
    expect(trekStep(lose(trek))).toBe('lost')
  })

  it('adds someone new after a loss and sends the same enemy again', () => {
    for (const won of [0, 3, 9]) {
      const trek = runTo(won)
      const after = lose(trek)
      expect(recruits(after)).not.toEqual(recruits({ ...trek, party: trek.party.slice(0, -1) }))
      const again = toFight(after)
      expect(again.party).toHaveLength(trek.party.length + 1)
      expect(trekStage(again).battle).toEqual(trekStage(trek).battle)
      // Winning then brings one ally, not two.
      const next = win(again)
      if (won < BATTLES - 1) expect(toFight(next).party).toHaveLength(again.party.length + 1)
    }
  })

  it('does not take the light of a relic for a loss', () => {
    const lamp = relics.find(({ id }) => id === 'lamp')
    if (!lamp) throw new Error('No lamp')
    const trek = takeRelic(runTo(3), lamp)
    expect(trek.lights).toBe(4)
    expect(trekStep({ ...trek, relics: ['lamp'] })).toBe('fight')
  })

  it('sends out everyone until there are more than eight, then leaves the rest on the bench', () => {
    for (let won = 0; won < BATTLES; won++) {
      const trek = runTo(won)
      const stage = trekStage(trek)
      expect(stage.pool).toHaveLength(5 + won)
      expect(stage.pick).toBe(Math.min(8, 5 + won))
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
    const forms = plain.forms.map((form) => ({ ...form, hp: 9999 }))
    const { dealt } = simulate({ ...plain, forms, rounds: 1 }, line)
    const ring = { ...trekStage({ ...trek, relics: ['ring'] }).battle, forms, rounds: 1 }
    expect(simulate(ring, line).dealt - dealt).toBe(2)
  })

  it('shows the same enemy while recruiting as in the battle, whatever the party', () => {
    for (let won = 1; won < BATTLES; won++) {
      const trek = { ...runTo(won), relics: [] }
      const before = { ...trek, party: trek.party.slice(0, -1) }
      expect(trekStep(before)).not.toBe('fight')
      expect(trekStage(before).battle).toEqual(trekStage(trek).battle)
    }
  })

  it('lets five set out of twelve, two of each role, with someone among them who strikes', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 200; seed++) {
      const trek = newTrek(seed)
      const ids = aspirants(trek)
      expect(aspirants({ ...trek })).toEqual(ids)
      expect(ids).toHaveLength(ASPIRANTS)
      expect(new Set(ids).size).toBe(ASPIRANTS)
      const others = ids.map(getUnit)
      expect(others.map(({ role }) => role)).toEqual(
        Object.keys(roles).flatMap((role) => [role, role])
      )
      expect(others.some(({ ops }) => attacks(ops))).toBe(true)
      for (const id of ids) seen.add(id)
    }
    expect(seen.size).toBeGreaterThan(190)
  })

  it('lines up the five in the order they were chosen', () => {
    const trek = newTrek(3)
    const five = aspirants(trek).slice(-FOUNDERS).reverse()
    const chosen = muster(trek, five)
    expect(trekStep(chosen)).toBe('fight')
    expect(trekStage(chosen)).toMatchObject({ pool: five, first: five, pick: FOUNDERS })
    expect(trekStage(chosen).battle).toEqual(trekStage(trek).battle)
  })

  it('keeps the orders of the rounds until the battle is decided', () => {
    const trek = runTo(4)
    const first = trek.order
    const second = [...first].reverse()
    const paused = hold({ ...hold(trek), order: second })
    expect(paused.past).toEqual([first, second])
    expect(trekStep(paused)).toBe('fight')
    expect(win(paused).past).toEqual([])
    expect(lose(paused).past).toEqual([])
  })

  it('draws every enemy sooner or later, never the same one twice in a run', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 300; seed++) {
      const names = Array.from({ length: BATTLES }, (_, won) => {
        const stage = trekStage({ ...newTrek(seed), won })
        if (won === BATTLES - 1)
          expect(stages.find(({ id }) => id === '4-1')?.chapter).toBe(stage.chapter)
        return stage.name
      })
      expect(new Set(names).size).toBe(BATTLES)
      for (const name of names) seen.add(name)
    }
    expect(seen.size).toBe(packs.flatMap(({ foes }) => Object.keys(foes)).length)
  })

  it('leaves no enemy without a blow of its own', () => {
    for (const { from, foes } of packs)
      for (const id of Object.keys(foes))
        for (const { acts } of borrowedFoe(id, from).forms)
          expect(acts.some(({ ops }) => attacks(ops))).toBe(true)
  })

  it('weighs the blows of an enemy against the HP of the party', () => {
    // On the stage 26 against 24 HP, here against 60: still one blow too many.
    expect(borrowedFoe('1-3', 0).forms[0].acts[0].ops).toEqual([{ do: 'hit', power: 65 }])
  })

  // Some parties are out of luck, but no enemy may be a wall. These took the first of every offer
  // without a thought, and lost until the last light. A fifth of them must still have a way.
  it.each(
    packs.flatMap(({ from, to, foes }) =>
      Object.keys(foes).flatMap((stage) => [...new Set([from, to])].map((won) => ({ won, stage })))
    )
  )('leaves a way past the enemy of $stage after $won wins', ({ won, stage }) => {
    const random = randomFrom(9)
    const { forms } = borrowedFoe(stage, won)
    // Fewer parties than this say more about their luck than about the enemy.
    const parties = 80
    let beaten = 0
    for (let seed = 0; seed < parties && beaten < parties / 5; seed++) {
      let trek = runTo(won, seed)
      while (trek.lights > 0) trek = toFight(lose(trek))
      const { pool, pick, ...ahead } = trekStage(trek)
      // Whoever has not won by then never will.
      const battle = { ...ahead.battle, forms, rounds: 8 }
      // Before each round they weigh some orders against the last one, and take what does most harm.
      const past: Skill[][] = []
      while (past.length < battle.rounds) {
        const fresh = Array.from({ length: 50 }, () => shuffled(pool, pick, random).map(getUnit))
        const tries = [...past.slice(-1), ...fresh].map((line) => ({
          line,
          ...simulate(battle, line, false, past)
        }))
        const best = tries.sort((a, b) => b.progress - a.progress)[0]
        if (best.won) beaten++
        if (best.won || best.turns <= past.flat().length + best.line.length) break
        past.push(best.line)
      }
    }
    expect(beaten).toBe(parties / 5)
  })

  it('has a face for every enemy', () => {
    for (let seed = 0; seed < 30; seed++)
      for (let won = 0; won < BATTLES; won++)
        for (const { art } of trekStage(runTo(won, seed)).battle.forms)
          expect(foeFaces[art]).toBeDefined()
  })
})

describe('buff-de-buff toll', () => {
  const foe = (acts: EnemyAct[] = [], start?: StatusAmounts) => ({
    name: '的',
    art: 'slime',
    hp: 9999,
    acts,
    start
  })
  /** Three rounds stand for as many as it takes: the rules are the same, and there is an end. */
  const fight = (battle: Partial<Battle> = {}): Battle => ({
    hp: 200,
    rounds: 3,
    toll: 20,
    forms: [foe()],
    ...battle
  })
  const line = ['cook', 'priest', 'wizard']
  const party = line.map(getUnit)
  const idle: Skill = { ops: [], magic: false }
  const hpBy = (battle: Battle, order: Skill[]) =>
    simulate(battle, order, true).log.map(({ after }) => after.hp[US])

  it('lands once more at the end of each round and leaves the last to the final strike', () => {
    expect(hpBy(fight(), [idle, idle])).toEqual([200, 180, 180, 140, 140, 0])
    expect(hpBy(fight({ hurt: 50 }), [idle, idle])).toEqual([150, 130, 130, 90, 90, 0])
    // Without it the battle runs as on the stages.
    expect(hpBy(fight({ toll: undefined }), [idle, idle])).toEqual([200, 200, 200, 200, 200, 0])
  })

  it('stops after every round without a limit, however many there have been', () => {
    const endless = fight({ hp: 9999, rounds: Infinity })
    for (const rounds of [0, 1, 9]) {
      const past = Array.from({ length: rounds }, () => [idle, idle])
      const result = simulate(endless, [idle], true, past)
      expect(result).toMatchObject({ end: 'paused', won: false, turns: 2 * rounds + 1 })
      const strikes = result.log.at(-1)?.events.filter(({ type }) => type === 'hit')
      expect(strikes).toHaveLength(rounds + 1)
    }
    expect(simulate({ ...endless, hp: 60 }, [idle], false, [[idle]]).end).toBe('fell')
  })

  it('adds a shot to every attack of the enemy in each round, and to nothing else', () => {
    const act = (ops: Op[]) => ({ name: '技', wait: 1, magic: false, ops })
    const low = { is: 'hpAtMost', on: 'foe', percent: 50 } as const
    const then = [hit(9)]
    const forms = [
      foe([
        act([hit(3, { times: 2 }), { do: 'give', to: 'own', status: 'strength', n: 1 }]),
        act([{ do: 'if', when: low, then, else: [hit(1)] }])
      ])
    ]
    const endless = fight({ hp: 9999, rounds: Infinity, forms })
    const past = [line, line].map((ids) => ids.map(getUnit))
    const shown = battleTimeline(endless, line, undefined, false, [line, line]).rounds
    expect(shown.map((turns) => turns.map(({ foe }) => foe?.move.shots))).toEqual([
      [2, undefined, undefined],
      [3, 2, 2],
      [4, 3, 3]
    ])
    expect(shown[2][0].foe?.move.act.ops).toEqual([
      hit(3, { times: 4 }),
      { do: 'give', to: 'own', status: 'strength', n: 1 }
    ])
    // The cards say what the battle then does.
    const { log } = simulate(endless, party, true, past)
    const struck = log.map(
      ({ events }) => events.filter((e) => e.type === 'hit' && e.team === US).length
    )
    expect(struck).toEqual(shown.flat().map(({ foe }) => foe?.move.shots ?? 1))
    // The stages repeat their order without growing harder.
    const stage = battleTimeline({ ...endless, rounds: 2, toll: undefined }, line).rounds
    expect(stage[1][1].foe?.move.act).toBe(forms[0].acts[0])
  })

  it('wears down whoever dodges', () => {
    const battle = fight({ rounds: Infinity, start: { evade: 3 } })
    expect(hpBy(battle, [idle])).toEqual([200])
    const { log } = simulate(battle, [idle], true, [[idle], [idle]])
    expect(log.map(({ after }) => after.hp[US])).toEqual([200, 200, 140])
  })

  it('is a blow like any other', () => {
    expect(hpBy(fight({ start: { guard: 9 } }), [idle, idle])[1]).toBe(190)
    expect(hpBy(fight({ start: { barrier: 15 } }), [idle, idle])[1]).toBe(195)
    expect(hpBy(fight({ forms: [foe([], { stun: 1 })] }), [idle, idle])[1]).toBe(200)
  })

  it('takes the place of a move and leaves the clock of the enemy alone', () => {
    const blow = { name: '一打', wait: 3, magic: false, ops: [hit(1)] }
    const names = simulate(fight({ forms: [foe([blow])] }), [idle, idle], true).log.map(
      ({ events }) => events.flatMap((e) => (e.type === 'act' && e.team === FOE ? [e.name] : []))
    )
    expect(names).toEqual([[], ['重い一撃'], [], ['重い一撃'], ['一打'], ['とどめの一撃']])
  })

  it('shows on the cards what the battle then does', () => {
    const battle = fight({ hp: 9999, forms: [foe([{ ...idle, name: '待つ', wait: 2 }])] })
    const plan = battleTimeline(battle, line)
    const fought = battleTimeline(battle, line, simulate(battle, party, true))
    const foes = ({ rounds }: typeof plan) =>
      rounds.map((turns) => turns.map(({ foe }) => foe?.move.act.name))
    expect(foes(plan)).toEqual([
      [undefined, '待つ', '重い一撃'],
      [undefined, '待つ', '重い一撃'],
      [undefined, '待つ', undefined]
    ])
    expect(foes(fought)).toEqual(foes(plan))
    // It ends the round, so it stands behind the open slots as the final strike does.
    const cards = lineupCards(plan.rounds[0], 5)
    expect(cards.map(({ kind }) => kind).slice(-3)).toEqual(['empty', 'empty', 'foe'])
    expect(cards.at(-1)).toMatchObject({ move: { toll: true } })
  })
})

describe('buff-de-buff trek save', () => {
  afterEach(() => vi.unstubAllGlobals())

  /** A battle whose first round decides nothing. */
  function pausedTrek() {
    for (let seed = 0; ; seed++) {
      const trek = runTo(5, seed)
      const line = trek.order.map(getUnit)
      if (simulate(trekStage(trek).battle, line).end === 'paused') return hold(trek)
    }
  }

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
    const beaten = lose(runTo(2))
    const steps = [newTrek(5), runTo(0), win(runTo(2)), beaten, toFight(beaten), runTo(9)]
    for (const trek of steps) {
      writeTrek(trek)
      expect(readTrek()).toEqual(trek)
    }
    expect([...store.keys()]).toEqual(['buff-de-buff-trek'])
  })

  it('resumes between two rounds, with whoever was put in line for the next', () => {
    const store = stubStorage()
    const paused = pausedTrek()
    const bench = paused.party.filter((id) => !paused.order.includes(id))
    expect(bench.length).toBeGreaterThan(0)
    const next = { ...paused, order: [bench[0], ...paused.order.slice(1)] }
    writeTrek(next)
    expect(readTrek()).toEqual(next)
    // Orders that no longer lead to a pause: the battle begins again, and the run goes on.
    const { order } = paused
    const decided = Array.from({ length: 50 }, () => order)
    for (const past of [[[]], decided, [['nobody']], [[...order, bench[0]]], 'x', 3]) {
      store.set('buff-de-buff-trek', JSON.stringify({ ...next, past }))
      expect(readTrek()).toEqual({ ...next, past: [] })
    }
    // Everyone has passed out by now.
    const beaten = { ...next, hurt: maxHp(next) - 1, relics: next.relics }
    store.set('buff-de-buff-trek', JSON.stringify(beaten))
    expect(readTrek()?.past).toEqual([])
  })

  it('lets a run from when three set out choose until it is as large as the others', () => {
    for (const short of [1, 2]) {
      const trek = runTo(4)
      const { past, ...old } = { ...trek, party: trek.party.slice(0, -short) }
      stubStorage(old)
      const read = readTrek()
      expect(read).toMatchObject({ party: old.party, past: [] })
      expect(read && toFight(read).party).toHaveLength(trek.party.length)
    }
  })

  it('does not resume a run that has ended', () => {
    stubStorage()
    writeTrek(win(runTo(9)))
    expect(readTrek()).toBeUndefined()
    writeTrek({ ...runTo(4), lights: -1 })
    expect(readTrek()).toBeUndefined()
  })

  it.each([
    null,
    3,
    {},
    { ...newTrek(1), won: 1 },
    { ...newTrek(1), lights: 2 },
    { ...runTo(2), party: [] },
    { ...runTo(2), won: -1 },
    { ...runTo(2), won: 1.5 },
    { ...runTo(2), party: ['warrior'] },
    { ...runTo(2), party: null },
    { ...runTo(2), lights: 4 },
    { ...runTo(2), lights: 0 },
    { ...runTo(2), hurt: -1 },
    { ...runTo(2), hurt: maxHp(runTo(2)) },
    { ...runTo(2), relics: ['ring', 'cup'] }
  ])('starts over from a broken record: %j', (value) => {
    stubStorage(value)
    expect(readTrek()).toBeUndefined()
  })

  it('goes on unhurt with a run from before wounds were kept', () => {
    const { hurt, ...old } = runTo(2)
    expect(hurt).toBe(0)
    stubStorage(old)
    expect(readTrek()).toEqual({ ...old, hurt: 0 })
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
