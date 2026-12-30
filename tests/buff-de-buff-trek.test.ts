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
  type Target,
  US
} from '#/lib/buff-de-buff/engine'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import { viewForHash } from '#/lib/buff-de-buff/navigation'
import { randomFrom, shuffled } from '#/lib/buff-de-buff/random'
import { emptySave } from '#/lib/buff-de-buff/save'
import { stages } from '#/lib/buff-de-buff/stages'
import { type StatusId, statuses } from '#/lib/buff-de-buff/statuses'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import {
  aspirants,
  BATTLES,
  borrowedFoe,
  FOUNDERS,
  foeAt,
  headFor,
  healing,
  hold,
  maxHp,
  muster,
  newTrek,
  openLanes,
  packs,
  readTrek,
  recruit,
  recruits,
  relicOffers,
  relics,
  rewardAhead,
  settle,
  type Trek,
  takeRelic,
  trekMap,
  trekStage,
  trekStep,
  wayAhead,
  writeTrek
} from '#/lib/buff-de-buff/trek'
import { getUnit, hit, roles, units } from '#/lib/buff-de-buff/units'

const win = (trek: Trek) => settle(trek, { won: true, hp: maxHp(trek) })
const lose = (trek: Trek) => settle(trek, { won: false, hp: 0 })

/** Whoever is chosen without a thought. */
const anyone = (trek: Trek, from: string[], many = 1) =>
  shuffled(from, many, randomFrom(trek.seed * 100 + trek.party.length))
const anyParty = (trek: Trek) => muster(trek, anyone(trek, aspirants(trek), FOUNDERS))

/** Choose without a thought until the next fight. */
function toFight(start: Trek) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'route') trek = headFor(trek, openLanes(trek)[0])
    else if (step === 'muster') trek = anyParty(trek)
    else if (step === 'recruit') trek = recruit(trek, anyone(trek, recruits(trek))[0])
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
  it('brings what the enemy had promised at once, and asks for the way after everything else', () => {
    for (let seed = 0; seed < 20; seed++) {
      const map = trekMap(seed)
      let trek = newTrek(seed)
      let joined = FOUNDERS
      for (let row = 0; row < BATTLES; row++) {
        if (row === 0) {
          expect(trekStep(trek)).toBe('muster')
          trek = anyParty(trek)
        } else if (row % 3 === 0) {
          expect(trekStep(trek)).toBe('relic')
          trek = takeRelic(trek, relicOffers(trek)[0])
        }
        if (row && map[row - 1][trek.path[row - 1]].reward === 'ally') {
          expect(trekStep(trek)).toBe('recruit')
          trek = recruit(trek, recruits(trek)[0])
          joined++
        }
        expect(trekStep(trek)).toBe('route')
        trek = headFor(trek, openLanes(trek)[0])
        expect(trekStage(trek).chapter).toBe(borrowedFoe(map[row][trek.path[row]].foe, row).chapter)
        expect(trekStep(trek)).toBe('fight')
        trek = win(trek)
      }
      expect(trekStep(trek)).toBe('cleared')
      expect(trek.party).toHaveLength(joined)
      expect(new Set(trek.party).size).toBe(joined)
      expect(trek.relics).toHaveLength(3)
    }
  })

  it('offers twelve strangers, two of each role', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const won of [0, 4, 9]) {
        const trek = runTo(won, seed)
        const offered = recruits(trek)
        expect(offered).toHaveLength(12)
        expect(new Set([...offered, ...trek.party]).size).toBe(12 + trek.party.length)
        expect(offered.map((id) => getUnit(id).role)).toEqual(
          Object.keys(roles).flatMap((role) => [role, role])
        )
      }
    }
  })

  it('carries wounds to the next battle', () => {
    const trek = runTo(0)
    const { hp } = trekStage(trek).battle
    const next = toFight(settle(trek, { won: true, hp: hp - 10 }))
    expect(trekStage(next).battle).toMatchObject({ hp: maxHp(next), hurt: 10 })
    expect(maxHp(next)).toBeGreaterThan(hp)
    const last = simulate(trekStage(next).battle, [])
    expect(last.hp).toBe(maxHp(next) - 10)
  })

  it('gives back up to half of the most HP after an enemy that promised a rest', () => {
    const lamp = relics.filter(({ rest }) => rest)
    expect(lamp).toHaveLength(1)
    const seen = new Set<string | undefined>()
    for (let seed = 0; seed < 20; seed++) {
      const trek = { ...runTo(4, seed), relics: [] }
      const most = maxHp(trek)
      const reward = rewardAhead(trek)
      const rest = reward === 'rest' ? most / 2 : 0
      seen.add(reward)
      expect(settle(trek, { won: true, hp: 1 }).hurt).toBe(most - 1 - rest)
      // Never more than was lost.
      expect(settle(trek, { won: true, hp: most - 5 }).hurt).toBe(rest ? 0 : 5)
      expect(healing(takeRelic(trek, lamp[0]), 1)).toBe(rest + (lamp[0].rest ?? 0))
    }
    expect([...seen].sort()).toEqual(['ally', 'rest'])
  })

  it('offers the same strangers however often it is asked', () => {
    for (let seed = 0; seed < 50; seed++) {
      const trek = runTo(0, seed)
      const offers = recruits(trek)
      expect(recruits({ ...trek })).toEqual(offers)
    }
    expect(recruits(runTo(0, 1))).not.toEqual(recruits(runTo(0, 2)))
  })

  it('ends with the first loss', () => {
    for (const won of [0, 3, 9]) {
      const trek = lose(runTo(won))
      expect(trekStep(trek)).toBe('lost')
      expect(trek.won).toBe(won)
    }
    // As long as any HP is left the run goes on.
    expect(trekStep(settle(runTo(0), { won: true, hp: 1 }))).toBe('recruit')
  })

  it('shows two enemies in every row, each with a way to it and a way on', () => {
    const forks = new Set<string>()
    for (let seed = 0; seed < 100; seed++) {
      const map = trekMap(seed)
      expect(trekMap(seed)).toEqual(map)
      expect(map).toHaveLength(BATTLES)
      map.forEach((spots, row) => {
        expect(spots).toHaveLength(2)
        const ways = spots.flatMap(({ exits }) => exits)
        const last = row === BATTLES - 1
        expect(new Set(ways)).toEqual(new Set(last ? [] : [0, 1]))
        for (const { exits } of spots) expect(exits.length > 0).toBe(!last)
        // Someone always has a choice, and what is chosen is an ally or a rest.
        if (!last) expect(ways.length).toBeGreaterThan(2)
        forks.add(JSON.stringify(spots.map(({ exits }) => exits)))
        const rewards = spots.map(({ reward }) => reward).sort()
        expect(rewards).toEqual(
          last ? [undefined, undefined] : row < 2 ? ['ally', 'ally'] : ['ally', 'rest']
        )
      })
    }
    // Three ways to cross, and the end.
    expect(forks.size).toBe(4)
  })

  it('knows what can still be reached', () => {
    for (let seed = 0; seed < 20; seed++) {
      expect(wayAhead(newTrek(seed)).map(({ length }) => length)).toEqual(Array(BATTLES).fill(2))
      const map = trekMap(seed)
      const trek = runTo(4, seed)
      const there = wayAhead(trek)
      expect(there.slice(0, 4)).toEqual([[], [], [], []])
      expect(there[4]).toEqual([trek.path[4]])
      expect(there[5]).toEqual(map[4][trek.path[4]].exits)
      expect(openLanes(win(trek))).toEqual(there[5])
      expect(wayAhead(win(trek))[5]).toEqual(there[5])
    }
  })

  it('sends out everyone until there are more than eight, then leaves the rest on the bench', () => {
    for (let won = 0; won < BATTLES; won++) {
      const trek = runTo(won)
      const stage = trekStage(trek)
      expect(stage.pool).toEqual(trek.party)
      expect(stage.pick).toBe(Math.min(8, trek.party.length))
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
      expect(relic.start || relic.hp || relic.rest).toBeTruthy()
    }
    const line = ['warrior', 'priest', 'wizard'].map(getUnit)
    const forms = plain.forms.map((form) => ({ ...form, hp: 9999 }))
    const { dealt } = simulate({ ...plain, forms, rounds: 1 }, line)
    const ring = { ...trekStage({ ...trek, relics: ['ring'] }).battle, forms, rounds: 1 }
    expect(simulate(ring, line).dealt - dealt).toBe(3)
  })

  it('has only relics whose effects last', () => {
    for (const { start = {} } of relics)
      for (const id of Object.keys(start) as StatusId[]) expect(statuses[id].permanent).toBe(true)
  })

  it('offers three relics, none of them without use', () => {
    const offered = new Set<string>()
    for (const won of [3, 6, 9])
      for (let seed = 0; seed < 100; seed++) {
        const there = runTo(won, seed)
        const trek = { ...there, relics: there.relics.slice(1) }
        const skills = JSON.stringify(trek.party.map((id) => getUnit(id).ops))
        const offers = relicOffers(trek)
        expect(new Set(offers.map(({ id }) => id)).size).toBe(3)
        for (const { id, element, rest } of offers) {
          expect(trek.relics).not.toContain(id)
          if (element) expect(skills).toMatch(new RegExp(`"(${element}|${element}blade)"`))
          if (rest) expect(won).toBeLessThan(BATTLES - 1)
          offered.add(id)
        }
      }
    expect(offered.size).toBe(relics.length)
  })

  it('shows whoever can come next while the party is chosen, just as they then fight', () => {
    for (let won = 0; won < BATTLES; won++) {
      const trek = runTo(won)
      const choosing = { ...trek, path: trek.path.slice(0, won), party: trek.party.slice(0, -1) }
      const lanes = wayAhead(choosing)[won]
      expect(lanes).toEqual(openLanes(choosing))
      for (const lane of lanes)
        expect(trekStage(headFor({ ...choosing, party: trek.party }, lane)).battle.forms).toEqual(
          foeAt(choosing, won, lane).forms
        )
    }
  })

  it('lets three set out of twenty-four, four of each role, with someone among them who strikes', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 200; seed++) {
      const trek = newTrek(seed)
      const ids = aspirants(trek)
      expect(aspirants({ ...trek })).toEqual(ids)
      expect(ids).toHaveLength(24)
      expect(new Set(ids).size).toBe(24)
      const others = ids.map(getUnit)
      expect(others.map(({ role }) => role)).toEqual(
        Object.keys(roles).flatMap((role) => Array(4).fill(role))
      )
      expect(others.some(({ ops }) => attacks(ops))).toBe(true)
      for (const id of ids) seen.add(id)
    }
    expect(seen.size).toBeGreaterThan(190)
  })

  /** Everyone who ever offers to set out. */
  const offered = new Set(Array.from({ length: 300 }, (_, seed) => aspirants(newTrek(seed))).flat())

  it('leaves at home whoever grows with every bit of HP lost', () => {
    const grows = units.filter(({ ops }) =>
      ops.some((op) => op.do === 'hit' && op.scale?.by === 'lost')
    )
    expect(grows.map(({ id }) => id)).toEqual(['gladiator'])
    for (let seed = 0; seed < 300; seed++) {
      const trek = runTo(1, seed)
      expect(aspirants(trek)).not.toContain('gladiator')
      expect(recruits(trek)).not.toContain('gladiator')
    }
  })

  it('leaves at home whoever leaves little or nothing of the blows of the enemy', () => {
    // A blow every turn, by weapon and by magic in turn. One of those left at home needs a wet enemy.
    const blow = (ops: Op[], magic: boolean): EnemyAct => ({ name: '攻撃', wait: 1, magic, ops })
    const acts = [blow([hit(50)], false), blow([hit(50, { element: 'fire' })], true)]
    const forms = [{ name: '的', art: 'slime', hp: 1e6, start: { wet: 9 }, acts }]
    const idle: Skill = { ops: [], magic: false }
    /** What gets through in a round, after some others just like it. */
    const blows = (skill: Skill, rounds = 0) => {
      const line = [skill, ...Array(5).fill(idle)]
      const past = Array(rounds).fill(line)
      return simulate({ hp: 1e6, forms, rounds: Infinity, toll: 1 }, line, true, past)
        .log.slice(rounds * line.length)
        .flatMap(({ events }) => events)
        .flatMap((e) => (e.type === 'hit' && e.team === US ? e.amount : []))
    }
    /** However much a defence takes off, it leaves more of a blow than a frog has. */
    const landed = (skill: Skill) => blows(skill).filter((amount) => amount >= 10).length
    const foiling = units.filter((unit) => landed(unit) < landed(idle)).map(({ id }) => id)
    expect(foiling).toHaveLength(25)
    // One more leaves a quarter of what comes by weapon, and one takes off more in every round.
    expect(blows(getUnit('fairy'))).toContain(12)
    expect(Math.max(...blows(getUnit('bailiff'), 7))).toBeLessThanOrEqual(1)
    for (const id of [...foiling, 'fairy', 'bailiff']) expect(offered).not.toContain(id)
  })

  it('leaves at home whoever waits for what nobody who comes along can bring about', () => {
    const allies = [...offered].map(getUnit)
    const gives = (ops: Op[], to: Target): StatusId[] =>
      ops.flatMap((op) => {
        if (op.do === 'if') return gives([...op.then, ...op.else], to)
        return op.do === 'give' && op.to === to ? op.status : []
      })
    const there = {
      own: new Set(allies.flatMap(({ ops }) => gives(ops, 'own'))),
      foe: new Set(allies.flatMap(({ ops }) => gives(ops, 'foe')))
    }
    const inVain = units.filter(({ ops }) =>
      ops.some((op) => {
        if (op.do !== 'if' || op.when.is !== 'has') return false
        const { on, any } = op.when
        return !any.some((id) => there[on].has(id))
      })
    )
    expect(inVain.map(({ name }) => name)).toEqual(['鉄球使い', '闘牛士', '砕氷兵'])
    expect(allies.filter((ally) => inVain.includes(ally))).toEqual([])
  })

  it('lets everyone else come sooner or later', () => {
    // 27 who foil blows, three who would wait in vain and one who grows with every bit of HP lost.
    expect(offered.size).toBe(units.length - 31)
    for (let seed = 0; seed < 300; seed++)
      for (const id of recruits(runTo(1, seed))) expect(offered).toContain(id)
  })

  it('lines up the three in the order they were chosen', () => {
    const trek = newTrek(3)
    const three = aspirants(trek).slice(-3).reverse()
    const chosen = headFor(muster(trek, three), 0)
    expect(trekStep(chosen)).toBe('fight')
    expect(trekStage(chosen)).toMatchObject({ pool: three, first: three, pick: 3 })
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

  it('draws every enemy sooner or later, never the same one twice on a map', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 300; seed++) {
      const names = trekMap(seed).flatMap((spots, row) =>
        spots.map(({ foe }) => {
          const { chapter, forms } = borrowedFoe(foe, row)
          if (row === BATTLES - 1)
            expect(stages.find(({ id }) => id === '4-1')?.chapter).toBe(chapter)
          return forms[0].name
        })
      )
      expect(new Set(names).size).toBe(2 * BATTLES)
      for (const name of names) seen.add(name)
    }
    expect(seen.size).toBe(packs.flatMap(({ foes }) => Object.keys(foes)).length)
  })

  it('gives every enemy one element to fear, in all its forms and as on its stage', () => {
    const feared: Record<string, number> = {}
    for (const { from, foes } of packs)
      for (const id of Object.keys(foes)) {
        const [[weakness, ...more], ...later] = borrowedFoe(id, from).forms.map(
          ({ weak = [] }) => weak
        )
        expect(more).toEqual([])
        for (const weak of later) expect(weak).toEqual([weakness])
        const own = stages.find((stage) => stage.id === id)?.battle.forms ?? []
        for (const { weak } of own) if (weak) expect(weak).toEqual([weakness])
        feared[weakness] = (feared[weakness] ?? 0) + 1
      }
    // No element is a better bet than the others before the map is seen.
    expect(Object.keys(feared).sort()).toEqual(['bolt', 'dark', 'fire', 'holy', 'ice'])
    expect(Math.max(...Object.values(feared)) - Math.min(...Object.values(feared))).toBeLessThan(3)
  })

  it('leaves no enemy without a blow of its own', () => {
    for (const { from, foes } of packs)
      for (const id of Object.keys(foes))
        for (const { acts } of borrowedFoe(id, from).forms)
          expect(acts.some(({ ops }) => attacks(ops))).toBe(true)
  })

  it('strikes harder from battle to battle, but never ends a run in one blow', () => {
    // On the stage 26 against 24 HP, here against 17.
    expect(borrowedFoe('1-3', 0).forms[0].acts[0].ops).toEqual([{ do: 'hit', power: 18 }])
    const tolls = Array.from({ length: BATTLES }, (_, won) => trekStage(runTo(won)).battle.toll)
    expect(tolls).toEqual([7, 8, 9, 10, 12, 13, 14, 15, 16, 18])
    // The first round without any defence, from full HP.
    const line: Skill[] = Array(8).fill({ ops: [], magic: false })
    for (const { to, foes } of packs)
      for (const id of Object.keys(foes))
        for (const form of borrowedFoe(id, to).forms) {
          const battle = { hp: 1e6, forms: [{ ...form, hp: 1e6 }], rounds: Infinity, toll: 0 }
          const most = maxHp({ ...newTrek(0), won: to })
          for (const { events } of simulate(battle, line, true).log) {
            const hits = events.filter((e) => e.type === 'hit' && e.team === US)
            expect(hits.reduce((sum, e) => sum + ('amount' in e ? e.amount : 0), 0)).toBeLessThan(
              most
            )
          }
        }
  })

  // Some parties are out of luck, but no enemy may be a wall. These took anyone who offered to come
  // and the first way on without a thought. A fifth of them must still get past.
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
      const trek = runTo(won, seed)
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

  /** A battle whose first round decides nothing, with someone left on the bench. */
  function pausedTrek() {
    for (let seed = 0; ; seed++) {
      const trek = runTo(8, seed)
      const line = trek.order.map(getUnit)
      if (trek.party.length === line.length) continue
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
    const next = win(runTo(2))
    const equipped = takeRelic(next, relicOffers(next)[0])
    const wounded = settle(runTo(1), { won: true, hp: 7 })
    const steps = [newTrek(5), anyParty(newTrek(5)), runTo(0), wounded, next, equipped, runTo(9)]
    for (const trek of steps) {
      writeTrek(trek)
      expect(readTrek()).toEqual(trek)
    }
    expect([...store.keys()]).toEqual(['buff-de-buff-trek'])
  })

  it('keeps the share of the HP lost when the rules give more or less of it', () => {
    const store = stubStorage()
    const back = (trek: object) => {
      store.set('buff-de-buff-trek', JSON.stringify(trek))
      return readTrek()
    }
    const plain = { ...runTo(4), relics: ['ring'] }
    for (const trek of [plain, { ...plain, relics: ['cup'] }]) {
      const now = maxHp(trek)
      // Stored without the most HP while there was half as much again.
      expect(back({ ...trek, hurt: 0 })).toEqual(trek)
      expect(back({ ...trek, hurt: 0.75 * now })).toEqual({ ...trek, hurt: now / 2 })
      // As long as any HP was left the run goes on, though it was more than there is now.
      expect(back({ ...trek, hurt: 1.5 * now - 1 })).toEqual({ ...trek, hurt: now - 1 })
      expect(back({ ...trek, hurt: 1.5 * now })).toBeUndefined()
      expect(back({ ...trek, hurt: 30, most: 5 * now })).toEqual({ ...trek, hurt: 6 })
      expect(back({ ...trek, hurt: 30, most: now })).toEqual({ ...trek, hurt: 30 })
    }
  })

  it('goes on with a run from when the way was chosen before the party', () => {
    stubStorage()
    const next = win(runTo(1))
    for (const [trek, step] of [
      [headFor(newTrek(5), 1), 'muster'],
      [headFor(next, openLanes(next)[0]), 'recruit']
    ] as const) {
      writeTrek(trek)
      const back = readTrek()
      expect(back).toEqual(trek)
      expect(trekStep(trek)).toBe(step)
      // Only the enemy on the way is left to choose for, and nobody asks for the way again.
      expect(wayAhead(trek)[trek.won]).toEqual(trek.path.slice(-1))
      const ready = step === 'muster' ? anyParty(trek) : recruit(trek, recruits(trek)[0])
      expect(trekStep(ready)).toBe('fight')
    }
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
    writeTrek({ ...next, hurt: maxHp(next) - 1 })
    expect(readTrek()?.past).toEqual([])
  })

  it('does not resume a run that has ended', () => {
    stubStorage()
    writeTrek(win(runTo(9)))
    expect(readTrek()).toBeUndefined()
    writeTrek(lose(runTo(4)))
    expect(readTrek()).toBeUndefined()
  })

  it.each([
    null,
    3,
    {},
    { ...newTrek(1), won: 1 },
    { ...newTrek(1), path: undefined },
    { ...newTrek(1), path: [2] },
    { ...newTrek(1), path: [0, 0] },
    { ...runTo(2), party: [] },
    { ...runTo(2), won: -1 },
    { ...runTo(2), won: 1.5 },
    { ...runTo(2), party: ['warrior'] },
    // From when five set out.
    { ...runTo(2), party: [...runTo(2).party, 'warrior', 'priest'] },
    { ...runTo(2), party: null },
    { ...runTo(2), path: runTo(2).path.slice(0, -2) },
    { ...runTo(2), path: ['0', '0', '0'] },
    // From before the map.
    { seed: 1, won: 2, lights: 3, party: runTo(2).party, order: [], relics: [], hurt: 0 },
    { ...runTo(2), hurt: undefined },
    { ...runTo(2), hurt: -1 },
    { ...runTo(2), hurt: maxHp(runTo(2)), most: maxHp(runTo(2)) },
    { ...runTo(2), most: 0 },
    { ...runTo(2), most: 'all' },
    { ...runTo(2), relics: ['ring', 'cup'] }
  ])('starts over from a broken record: %j', (value) => {
    stubStorage(value)
    expect(readTrek()).toBeUndefined()
  })

  it('lets a relic that is no more be chosen again', () => {
    const trek = { ...runTo(4), relics: [] }
    stubStorage({ ...trek, relics: ['clock'] })
    const back = readTrek()
    expect(back).toEqual(trek)
    expect(back && trekStep(back)).toBe('relic')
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
