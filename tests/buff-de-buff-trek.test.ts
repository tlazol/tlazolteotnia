import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  attacks,
  type Battle,
  type Boon,
  type EnemyAct,
  FOE,
  natures,
  type Op,
  type Skill,
  type StatusAmounts,
  simulate,
  type Target,
  US
} from '#/lib/buff-de-buff/engine'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import { isGrown, rootOf } from '#/lib/buff-de-buff/growth'
import { viewForHash } from '#/lib/buff-de-buff/navigation'
import { randomFrom, shuffled } from '#/lib/buff-de-buff/random'
import { getRelic, relics, relicText, suits } from '#/lib/buff-de-buff/relics'
import { emptySave } from '#/lib/buff-de-buff/save'
import { stages } from '#/lib/buff-de-buff/stages'
import { type StatusId, statuses } from '#/lib/buff-de-buff/statuses'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import {
  ACTS,
  actOf,
  aspirants,
  battleAgainst,
  bossRow,
  FOUNDERS,
  foeAt,
  founders,
  GROWTH,
  headFor,
  hold,
  INSIGHTS,
  inspired,
  isKnown,
  isPrize,
  isUseful,
  LEGS,
  LINE,
  landOf,
  learn,
  levelOf,
  lineAhead,
  maxHp,
  muster,
  newTrek,
  openLanes,
  type Part,
  parts,
  REST,
  ROWS,
  readTrek,
  recruit,
  recruits,
  relicOffers,
  restHere,
  type Spot,
  settle,
  spotOf,
  type Trek,
  takeRelic,
  tally,
  trekMap,
  trekStage,
  trekStep,
  victories,
  wayAhead,
  writeTrek
} from '#/lib/buff-de-buff/trek'
import {
  BOSS_ROWS,
  borrowedFoe,
  bosses,
  burden,
  packs,
  type Rank,
  weaknessOf
} from '#/lib/buff-de-buff/trek-foes'
import { getUnit, hit, natureOf, roles, units } from '#/lib/buff-de-buff/units'

const win = (trek: Trek) => settle(trek, { won: true, hp: maxHp(trek) - trek.hurt })
const lose = (trek: Trek) => settle(trek, { won: false, hp: 0 })

/** Whoever is chosen without a thought. */
const anyone = (trek: Trek, from: string[]) =>
  shuffled(from, 1, randomFrom(trek.seed * 100 + trek.party.length))[0]
const anyParty = (trek: Trek) => muster(trek, anyone(trek, aspirants(trek)))

/** The first way on, or the first to a spot of some kind. */
function onwards(trek: Trek, kind?: Spot['kind']) {
  const lanes = openLanes(trek)
  const spots = trekMap(trek.seed)[trek.row]
  return headFor(trek, lanes.find((lane) => spots[lane].kind === kind) ?? lanes[0])
}

/** Take one step without a thought, unless there is someone to fight. */
function step(trek: Trek, kind?: Spot['kind']) {
  const next = trekStep(trek)
  if (next === 'route') return onwards(trek, kind)
  if (next === 'muster') return anyParty(trek)
  if (next === 'recruit') return recruit(trek, anyone(trek, recruits(trek)))
  if (next === 'relic') return takeRelic(trek, relicOffers(trek)[0])
}

function toFight(start: Trek, kind?: Spot['kind']) {
  for (let trek = start; ; ) {
    const next = step(trek, kind)
    if (!next) return trek
    trek = next
  }
}

/** At the first fight from a row on. */
function runTo(row: number, seed = 1, kind?: Spot['kind'], fight = win) {
  let trek = toFight(newTrek(seed), kind)
  while (trek.row < row) trek = toFight(fight(trek), kind)
  return trek
}

/** Every battle won in two rounds, which is about what it takes, with the flashes of insight in them. */
function winWiser(start: Trek) {
  let trek = start
  for (let round = 0; round < 2; round++) {
    const line = lineAhead(trek)
    const ids = trek.order.filter((_, i) => line[i].becomes)
    trek = hold(learn(trek, ids))
  }
  return win(trek)
}

/** Every step of a run that is won, one after another. */
function* walk(seed: number, kind?: Spot['kind']) {
  let trek = newTrek(seed)
  while (trekStep(trek) !== 'cleared') {
    yield { trek, step: trekStep(trek) }
    trek = step(trek, kind) ?? win(trek)
  }
}

/** At the first step of a kind from a row on. */
function runToStep(wanted: ReturnType<typeof trekStep>, row = 0, seed = 1, kind?: Spot['kind']) {
  for (const { trek, step } of walk(seed, kind)) if (step === wanted && trek.row >= row) return trek
  throw new Error(`No ${wanted} from row ${row}`)
}

/** The same parties for every enemy that can be met in a row. */
const strolled = new Map<number, Trek[]>()
function strollers(row: number) {
  const known = strolled.get(row) ?? seeds(60).map((seed) => runTo(row, seed, 'scout', winWiser))
  strolled.set(row, known)
  return known
}

const seeds = (count: number) => Array.from({ length: count }, (_, seed) => seed)

describe('buff-de-buff trek', () => {
  it('asks for one thing after another, from the one to set out with to the last boss', () => {
    for (const seed of seeds(20)) {
      const map = trekMap(seed)
      let trek = newTrek(seed)
      expect(trekStep(trek)).toBe('muster')
      trek = anyParty(trek)
      let joined = FOUNDERS
      let won = 0
      for (let row = 0; row < ROWS; row++) {
        expect(trek.row).toBe(row)
        expect(trekStep(trek)).toBe('route')
        const [lane] = openLanes(trek)
        const { kind } = map[row][lane]
        trek = headFor(trek, lane)
        if (kind === 'scout') {
          expect(trekStep(trek)).toBe('recruit')
          trek = recruit(trek, recruits(trek)[0])
          joined++
        } else if (kind !== 'rest') {
          expect(trekStep(trek)).toBe('fight')
          expect(trekStage(trek).chapter).toBe(landOf(row))
          trek = win(trek)
          won++
          if (row < ROWS - 1) {
            expect(trekStep(trek)).toBe('relic')
            trek = takeRelic(trek, relicOffers(trek)[0])
          }
        }
      }
      expect(trekStep(trek)).toBe('cleared')
      expect(victories(trek)).toBe(won)
      expect(trek.party).toHaveLength(joined)
      expect(new Set(trek.party).size).toBe(joined)
      // The last boss brings nothing but the end.
      expect(trek.relics).toHaveLength(won - 1)
    }
  })

  /** How many of some allies strike with each nature, or have another role. */
  const castOf = (ids: string[]) => {
    const many = (role: string) => ids.filter((id) => getUnit(id).role === role).length
    return Object.fromEntries(Object.keys(roles).map((role) => [role, many(role)]))
  }
  const helpers = Object.keys(roles).filter((role) => !natures.some((nature) => nature === role))

  const fighters = (ids: string[]) =>
    ids.flatMap((id) => natures.find((nature) => getUnit(id).role === nature) ?? [])
  /** What those in the party strike with, though some of them have another role. */
  const shared = (party: string[]) => party.flatMap((id) => natureOf(getUnit(id)) ?? [])

  it('offers three strangers, most of the part on the map and one who strikes as the party does', () => {
    const asked = new Set<string>()
    for (const seed of seeds(50))
      for (const { trek, step } of walk(seed, 'scout')) {
        if (step !== 'recruit') continue
        const offered = recruits(trek)
        expect(recruits({ ...trek })).toEqual(offered)
        expect(new Set([...offered, ...trek.party]).size).toBe(3 + trek.party.length)
        const part = spotOf(trek)?.part ?? 'strike'
        const cast = castOf(offered)
        const many = parts[part].roles.map((role) => cast[role])
        expect(many).toEqual({ strike: [1, 1, 1], guard: [2], boost: [2], weaken: [1, 1] }[part])
        expect(fighters(offered)).toHaveLength(part === 'strike' ? 3 : 1)
        expect(fighters(offered).some((nature) => shared(trek.party).includes(nature))).toBe(true)
        asked.add(offered.join())
      }
    expect(asked.size).toBeGreaterThan(300)
    // Nobody asks where nobody can join.
    expect(recruits(newTrek(1))).toEqual([])
    expect(recruits(runTo(0, 1))).toEqual([])
  })

  it('has more often someone to strike as most of the party does', () => {
    const askings = seeds(500)
      .map((seed) => runToStep('recruit', 0, seed, 'scout'))
      .filter((trek) => spotOf(trek)?.part !== 'strike')
      .slice(0, 300)
    const met = (party: string[]) => {
      const all = askings.flatMap((trek) => fighters(recruits({ ...trek, party })))
      return Object.fromEntries(
        natures.map((nature) => [nature, all.filter((one) => one === nature).length])
      )
    }
    for (const [id, nature] of [
      ['warrior', 'physical'],
      ['stormcaller', 'magic'],
      ['nightmare', 'mind']
    ])
      expect(met(['cook', 'priest', id])[nature]).toBe(300)
    // Of two natures it is more often the one with more allies, but not every time.
    const mixed = met(['pyromancer', 'comet', 'salamander', 'warrior'])
    expect(mixed.magic).toBeLessThan(300)
    expect(mixed.magic).toBeGreaterThan(1.3 * mixed.physical)
    expect(mixed.physical).toBeGreaterThan(0)
    expect(mixed.mind).toBe(0)
    // With none to go by, it can be any of them, but there is always one.
    const any = met(['cook', 'priest'])
    expect(any.physical + any.magic + any.mind).toBe(300)
    for (const many of Object.values(any)) expect(many).toBeGreaterThan(80)
  })

  it('carries wounds to the next battle', () => {
    const trek = runTo(0)
    const { hp } = trekStage(trek).battle
    const next = toFight(settle(trek, { won: true, hp: hp - 10 }), 'fight')
    expect(trekStage(next).battle).toMatchObject({ hp: maxHp(next), hurt: 10 })
    expect(maxHp(next)).toBeGreaterThan(hp)
    expect(simulate(trekStage(next).battle, []).hp).toBe(maxHp(next) - 10)
  })

  const campOf = (id: string) => getRelic(id).camp ?? 0

  it('raises the level with every victory and with nothing else, and the most HP with it', () => {
    for (const kind of ['fight', 'scout'] as const)
      for (const { trek, step } of walk(3, kind)) {
        const level = levelOf(trek)
        const bare = { ...trek, relics: [] }
        expect(maxHp(bare)).toBe(maxHp({ ...newTrek(3) }) + GROWTH * (level - 1))
        if (step !== 'fight') continue
        expect(levelOf(win(trek))).toBe(level + 1)
        expect(levelOf(lose(trek))).toBe(level)
      }
    expect(levelOf(newTrek(3))).toBe(1)
  })

  it('gives back a share of the most HP at a rest, and goes on at once', () => {
    for (const seed of seeds(20)) {
      const restAt = (trek: Trek) =>
        openLanes(trek).find((lane) => trekMap(seed)[trek.row][lane].kind === 'rest')
      let trek = newTrek(seed)
      for (const there of walk(seed)) {
        trek = there.trek
        if (there.step === 'route' && trek.relics.length && restAt(trek) !== undefined) break
      }
      const lane = restAt(trek) ?? 0
      trek = { ...trek, relics: trek.relics.map(() => 'ring') }
      const most = maxHp(trek)
      const rest = (hurt: number, by = trek) => headFor({ ...by, hurt }, lane)
      expect(rest(most - 1).hurt).toBe(most - 1 - Math.round(REST * most))
      // Never more than was lost.
      expect(rest(5).hurt).toBe(0)
      expect(restHere({ ...trek, hurt: 5 })).toBe(5)
      const blanket = { ...trek, relics: ['blanket', ...trek.relics.slice(1)] }
      expect(rest(most - 1, blanket).hurt).toBe(
        most - 1 - Math.round((REST + campOf('blanket')) * most)
      )
      expect(rest(0)).toMatchObject({ row: trek.row + 1, party: trek.party, relics: trek.relics })
      expect(trekStep(rest(0))).toBe('route')
    }
  })

  it('gives HP back at the end of an act, and with the spurs for a quick victory', () => {
    const hurtBy = (trek: Trek) => maxHp(trek) - 1 - settle(trek, { won: true, hp: 1 }).hurt
    for (const [row, share] of [
      [0, 0],
      [bossRow(0), REST],
      [bossRow(1), REST],
      [bossRow(2), 0]
    ]) {
      const trek = { ...runTo(row), relics: [] }
      expect(trek.row).toBe(row)
      const most = maxHp(trek)
      expect(hurtBy(trek)).toBe(Math.round(share * most))
      const spurred = { ...trek, relics: ['spurs'] }
      expect(hurtBy(spurred)).toBe(Math.round((share + 0.1) * most))
      expect(hurtBy(hold(spurred))).toBe(Math.round(share * most))
      expect(settle(trek, { won: true, hp: most }).hurt).toBe(0)
    }
  })

  it('ends with the first loss', () => {
    for (const row of [0, 9, 29]) {
      const trek = lose(runTo(row))
      expect(trekStep(trek)).toBe('lost')
      expect(trek.row).toBe(row)
    }
    // As long as any HP is left the run goes on.
    expect(trekStep(settle(runTo(0), { won: true, hp: 1 }))).toBe('relic')
  })

  it('leads through three acts, always with someone to fight and a boss at the end', () => {
    const plans = new Set<string>()
    const starts = Array.from({ length: ACTS }, () => new Set<string>())
    for (const seed of seeds(200)) {
      const map = trekMap(seed)
      expect(trekMap(seed)).toEqual(map)
      expect(map).toHaveLength(ROWS)
      map.forEach((spots, row) => {
        const kinds = spots.map(({ kind }) => kind)
        if (row === bossRow(actOf(row))) {
          expect(kinds).toEqual(['boss'])
          return
        }
        expect(kinds).toContain('fight')
        expect(kinds).not.toContain('boss')
        // The last chance to get well.
        if (row + 1 === bossRow(actOf(row))) expect(kinds).toContain('rest')
      })
      for (let act = 0; act < ACTS; act++) {
        const kinds = map.slice(act * LEGS, bossRow(act)).flat()
        const many = (kind: Spot['kind']) => kinds.filter((spot) => spot.kind === kind).length
        plans.add([act, many('fight'), many('elite'), many('scout'), many('rest')].join())
        // Nobody needs a rest yet.
        const start = map[act * LEGS].map(({ kind }) => kind)
        expect(start).not.toContain('rest')
        starts[act].add(start.sort().join())
      }
      // Those who set out cannot be left to fight on for long.
      const early = map.slice(0, 3).flat()
      expect(early.map(({ kind }) => kind)).toContain('scout')
    }
    // No act always begins alike.
    for (const start of starts) expect(start.size).toBe(3)
    expect([...plans].sort()).toEqual(['0,28,2,8,7', '1,25,3,9,8', '2,27,3,7,8'])
  })

  it('tells for which part others can join, and has few who keep the party alive', () => {
    const firsts = new Set<string>()
    for (const seed of seeds(200)) {
      const map = trekMap(seed)
      const told = map.map((spots) => spots.flatMap(({ part }) => part ?? []))
      map.forEach((spots, row) => {
        for (const { kind, part } of spots) expect(!!part).toBe(kind === 'scout')
        // Where two of them lie ahead, there is something to choose by.
        expect(new Set(told[row]).size).toBe(told[row].length)
      })
      for (let act = 0; act < ACTS; act++) {
        const here = told.slice(act * LEGS, bossRow(act)).flat()
        const many = (Object.keys(parts) as Part[]).map(
          (part) => here.filter((one) => one === part).length
        )
        expect(many[1]).toBe(1)
        for (const few of many) expect(few).toBeLessThanOrEqual(3)
        expect(Math.min(many[0], many[2], many[3])).toBeGreaterThan(1)
      }
      firsts.add(told.flat()[0])
    }
    expect(firsts.size).toBe(4)
  })

  it('sets out five ways into every act, which then fork, meet and run straight on', () => {
    const all = [0, 1, 2, 3, 4]
    for (const seed of seeds(200)) {
      const map = trekMap(seed)
      expect(openLanes(newTrek(seed))).toEqual(all)
      /** How long the ways to each spot have gone straight on. */
      let straight: number[] = []
      map.forEach((spots, row) => {
        const [leg, act] = [row % LEGS, actOf(row)]
        const next = map[row + 1] ?? []
        const ways = spots.flatMap(({ exits }) => exits)
        if (row === bossRow(act)) {
          expect(ways).toEqual(row === ROWS - 1 ? [] : all)
          return
        }
        if (leg === 0) {
          straight = all.map(() => 0)
          const inner = map.slice(row, bossRow(act) - 1).flat()
          expect(new Set(inner.map(({ exits }) => exits.length))).toEqual(new Set([1, 2, 3]))
        }
        expect(spots).toHaveLength(5)
        for (const { exits } of spots) expect(exits.length).toBeGreaterThan(0)
        // Everyone can be reached, and no two ways cross.
        expect([...new Set(ways)]).toEqual(next.map((_, lane) => lane))
        expect(ways).toEqual([...ways].sort())
        if (row + 1 === bossRow(act)) return
        const after = next.map(() => 0)
        spots.forEach(({ exits }, lane) => {
          const run = exits.length > 1 ? 0 : straight[lane] + 1
          expect(run).toBeLessThan(3)
          for (const to of exits) after[to] = Math.max(after[to], run)
        })
        straight = after
      })
    }
  })

  it('makes it matter which way is taken', () => {
    /** For how many rows two ways out of one spot lead to different ones. */
    const apart: number[] = []
    for (const seed of seeds(100)) {
      const map = trekMap(seed)
      const onwards = (row: number, lanes: number[]) =>
        [...new Set(lanes.flatMap((lane) => map[row][lane].exits))].sort()
      map.forEach((spots, row) => {
        if (row % LEGS >= LEGS - 2) return
        for (const { exits } of spots)
          exits.slice(1).forEach((lane, i) => {
            let [one, other, at] = [[exits[i]], [lane], row + 1]
            while (one.join() !== other.join()) {
              one = onwards(at, one)
              other = onwards(at, other)
              at++
            }
            apart.push(at - row - 1)
          })
      })
    }
    // With two or three spots in a row it was 2.1.
    expect(apart.reduce((sum, rows) => sum + rows, 0) / apart.length).toBeGreaterThan(2.6)
  })

  it('puts a few much stronger ones on the way, whom anyone who looks ahead can avoid', () => {
    for (const seed of seeds(200)) {
      const map = trekMap(seed)
      const elites = map.flatMap((spots, row) =>
        spots.flatMap(({ kind }) => (kind === 'elite' ? row : []))
      )
      for (const row of elites) {
        // Not before others had the time to join, and never right before a boss.
        expect(row).toBeGreaterThan(2)
        expect(row % LEGS).toBeLessThan(LEGS - 2)
        expect(elites).not.toContain(row + 1)
      }
      expect(new Set(elites).size).toBe(elites.length)
      let lanes = openLanes(newTrek(seed))
      map.forEach((spots) => {
        const around = lanes.filter((lane) => spots[lane].kind !== 'elite')
        expect(around).not.toEqual([])
        lanes = [...new Set(around.flatMap((lane) => spots[lane].exits))]
      })
    }
    const whole = (rank: Rank) =>
      borrowedFoe('2-6', 14, rank).forms.reduce((sum, { hp }) => sum + hp, 0)
    expect(whole('elite')).toBeGreaterThan(2 * whole('fight'))
  })

  it('offers rare relics for beating one of them, and for nothing else', () => {
    for (const seed of seeds(60))
      for (const { trek, step } of walk(seed, 'elite')) {
        // The battle says so too. The others go by the name of whoever is fought.
        if (step === 'fight')
          expect(trekStage(trek).name === '強敵').toBe(spotOf(trek)?.kind === 'elite')
        if (step !== 'relic') continue
        // The relic follows right after the victory.
        const { kind } = trekMap(seed)[trek.row - 1][trek.path[trek.row - 1]]
        expect(isPrize(trek)).toBe(kind === 'elite')
        for (const { rare } of relicOffers(trek)) expect(!!rare).toBe(kind === 'elite')
      }
  })

  it('knows what can still be reached', () => {
    for (const seed of seeds(20)) {
      const map = trekMap(seed)
      expect(wayAhead(newTrek(seed)).map(({ length }) => length)).toEqual(
        map.map(({ length }) => length)
      )
      const trek = runTo(4, seed)
      const { row, path } = trek
      const there = wayAhead(trek)
      expect(there.slice(0, row).flat()).toEqual([])
      expect(there[row]).toEqual([path[row]])
      expect(there[row + 1]).toEqual(map[row][path[row]].exits)
      expect(openLanes(win(trek))).toEqual(there[row + 1])
      expect(wayAhead(win(trek))[row + 1]).toEqual(there[row + 1])
    }
  })

  it('tells nobody before the party is there', () => {
    for (const seed of seeds(20)) {
      const trek = { ...runTo(4, seed), relics: [] }
      trekMap(seed).forEach((spots, row) => {
        spots.forEach(({ kind }, lane) => {
          const met = ['fight', 'elite', 'boss'].includes(kind) && trek.path[row] === lane
          expect(isKnown(trek, row, lane)).toBe(met)
        })
      })
      expect(isKnown(trek, trek.row, trek.path[trek.row])).toBe(true)
      const { foe } = spotOf(trek) ?? {}
      expect(foeAt(trek, trek.row, trek.path[trek.row])).toEqual(
        borrowedFoe(foe ?? '', trek.row, spotOf(trek)?.kind as Rank)
      )
    }
  })

  it('sends out everyone until there are more than eight, then leaves the rest on the bench', () => {
    const sizes = new Set<number>()
    for (let row = 0; row < ROWS; row++) {
      const trek = runTo(row, 1, 'scout')
      const stage = trekStage(trek)
      expect(stage.pool).toEqual(trek.party)
      expect(stage.pick).toBe(Math.min(8, trek.party.length))
      expect(trek.order).toHaveLength(stage.pick)
      sizes.add(trek.party.length)
    }
    expect(Math.max(...sizes)).toBeGreaterThan(8)
  })

  const strengthOf = (id: string) => getRelic(id).start?.strength ?? 0

  it('gives the party the effects of its relics', () => {
    const trek = { ...runTo(0), relics: [] }
    const plain = trekStage(trek).battle
    // The others follow below.
    const steady = relics.filter(({ only, per }) => !only && !per)
    for (const relic of steady) {
      const { battle } = trekStage(takeRelic(trek, relic))
      expect(battle.hp - plain.hp).toBe(relic.hp ?? 0)
      expect(battle.start).toEqual(relic.start ?? {})
      expect(battle.boons).toEqual(relic.boons ?? [])
    }
    const all = trekStage({ ...trek, relics: steady.map(({ id }) => id) }).battle
    expect(all.boons).toEqual(steady.flatMap(({ boons = [] }) => boons))
    // Two with the same status add up.
    expect(all.start?.strength).toBe(strengthOf('ring') + strengthOf('contract'))
    const line = ['warrior', 'priest', 'wizard'].map(getUnit)
    // Whoever waits there, and whatever they fear.
    const forms = plain.forms.map((form) => ({ ...form, hp: 9999, weak: undefined }))
    const { dealt } = simulate({ ...plain, forms, rounds: 1 }, line)
    const ring = { ...trekStage({ ...trek, relics: ['ring'] }).battle, forms, rounds: 1 }
    expect(simulate(ring, line).dealt - dealt).toBe(strengthOf('ring'))
  })

  const carrying = (trek: Trek, ...ids: string[]): Trek => ({ ...trek, relics: ids })
  const startOf = (trek: Trek, row = trek.row) => battleAgainst(trek, [], row).start

  it('has relics for a boss, and for the battle after a rest or a new companion', () => {
    const after = (trek: Trek, kind: Spot['kind']): Trek => {
      const lane = trekMap(trek.seed)[trek.row - 1].findIndex((spot) => spot.kind === kind)
      return { ...trek, path: [...trek.path.slice(0, trek.row - 1), lane, ...trek.path.slice(-1)] }
    }
    const seen = new Set<string>()
    for (const seed of seeds(20))
      for (const { trek, step } of walk(seed)) {
        if (step !== 'fight' || !trek.row) continue
        for (const { kind } of trekMap(seed)[trek.row - 1]) {
          const there = carrying(after(trek, kind), 'regicide', 'flask', 'goblet')
          const boss = trek.row === bossRow(actOf(trek.row))
          const strength =
            (boss ? strengthOf('regicide') : 0) + (kind === 'rest' ? strengthOf('flask') : 0)
          expect(startOf(there)).toEqual(strength ? { strength } : {})
          expect(battleAgainst(there, [], trek.row).boons).toHaveLength(Number(kind === 'scout'))
          seen.add(`${kind} ${boss}`)
        }
      }
    expect([...seen].sort()).toEqual([
      'boss false',
      'elite false',
      'fight false',
      'fight true',
      'rest false',
      'rest true',
      'scout false'
    ])
  })

  it('has relics that count what the party has been through, and who is in it', () => {
    const counts = (trek: Trek, id: string) => tally(trek, getRelic(id))
    const early = runTo(0)
    expect(startOf(carrying(early, 'pelt'))).toEqual({
      strength: (LINE - FOUNDERS) * strengthOf('pelt')
    })
    expect(startOf(carrying(early, 'ledger', 'notch'))).toEqual({})
    const hpOf = (id: string) => getRelic(id).hp ?? 0
    expect(maxHp(carrying(early, 'pennant')) - maxHp(carrying(early))).toBe(
      FOUNDERS * hpOf('pennant')
    )
    expect(maxHp(carrying(early, 'laurel'))).toBe(maxHp(carrying(early)))

    const late = runTo(25, 2, 'scout')
    const spots = late.path.slice(0, late.row).map((lane, row) => trekMap(late.seed)[row][lane])
    const passed = (kind: Spot['kind']) => spots.filter((spot) => spot.kind === kind).length
    expect(counts(late, 'ledger')).toBe(passed('rest'))
    expect(counts(late, 'laurel')).toBe(2)
    expect(counts(late, 'notch')).toBe(victories(late))
    expect(counts(late, 'pennant')).toBe(late.party.length)
    expect(counts(late, 'weave')).toBe(new Set(late.party.map((id) => getUnit(id).role)).size)
    expect(late.party.length).toBeGreaterThanOrEqual(8)
    expect(counts(late, 'pelt')).toBe(0)
    expect(counts(late, 'ring')).toBeUndefined()
    expect(startOf(carrying(late, 'pelt'))).toEqual({})
    expect(startOf(carrying(late, 'notch'))).toEqual({
      strength: victories(late) * strengthOf('notch')
    })
    expect(maxHp(carrying(late, 'laurel')) - maxHp(carrying(late))).toBe(2 * hpOf('laurel'))
    const [boon] = battleAgainst(carrying(late, 'weave'), [], late.row).boons ?? []
    const [{ n }] = getRelic('weave').boons ?? []
    expect(boon.n).toBe(n * (counts(late, 'weave') ?? 0))
  })

  it('never takes the last HP for a relic', () => {
    const trek = carrying(runTo(0))
    const most = maxHp(trek)
    const at = (hurt: number) => takeRelic({ ...trek, hurt }, getRelic('contract'))
    expect(at(10)).toMatchObject({ hurt: 10 })
    expect(maxHp(at(10))).toBe(most - 25)
    for (const hurt of [most - 25, most - 1]) {
      expect(maxHp(at(hurt)) - at(hurt).hurt).toBe(1)
      expect(trekStep(at(hurt))).not.toBe('lost')
    }
  })

  it('has relics for the way on the map', () => {
    // No good to rest any more, unless something else helps.
    const resting = runToStep('route', 5)
    expect(restHere({ ...carrying(resting, 'candle'), hurt: 99 })).toBe(0)
    const both = { ...carrying(resting, 'candle', 'blanket'), hurt: 299 }
    const share = REST + campOf('candle') + campOf('blanket')
    expect(restHere(both)).toBe(Math.round(share * maxHp(both)))

    // Whoever joins brings something to eat.
    const joining = { ...carrying(runToStep('recruit', 5, 1, 'scout'), 'soup'), hurt: 90 }
    const [id] = recruits(joining)
    const { welcome = 0 } = getRelic('soup')
    expect(recruit(joining, id).hurt).toBe(90 - Math.round(welcome * maxHp(joining)))
    expect(recruit({ ...joining, hurt: 3 }, id).hurt).toBe(0)

    // Only the enemies right ahead are known.
    const foreseen = new Set<Spot['kind']>()
    for (const seed of seeds(20))
      for (const { trek, step } of walk(seed)) {
        if (step !== 'route') continue
        const there = carrying(trek, 'orb')
        trekMap(seed).forEach((spots, row) => {
          spots.forEach(({ kind }, lane) => {
            const enemy = ['fight', 'elite', 'boss'].includes(kind)
            const next = enemy && row === trek.row && openLanes(trek).includes(lane)
            expect(isKnown(there, row, lane)).toBe(isKnown(carrying(trek), row, lane) || next)
            if (next) foreseen.add(kind)
          })
        })
      }
    expect(foreseen).toEqual(new Set(['fight', 'elite', 'boss']))

    const choosing = runToStep('relic', 5)
    const [, ...others] = choosing.relics
    expect(relicOffers(carrying(choosing, 'ring', ...others))).toHaveLength(3)
    expect(relicOffers(carrying(choosing, 'keys', ...others))).toHaveLength(4)
  })

  it('has only relics that leave the enemy its blows, and tells what each of them does', () => {
    const foiling: StatusId[] = ['evade', 'parry', 'veil', 'reflect', 'blind', 'mini', 'attrition']
    /** Those that come at a price bring something bad as well. */
    const priced = new Set<string>()
    for (const relic of relics) {
      const { start = {}, boons = [] } = relic
      for (const id of Object.keys(start) as StatusId[]) expect(statuses[id].permanent).toBe(true)
      for (const { at, to, status, until } of boons) {
        expect(foiling).not.toContain(status)
        // It would be put off in every round, since a boon adds to the turns that are left. Once, before
        // anyone can have lit another, is fine.
        if (statuses[status].fuse) expect({ at, until }).toEqual({ at: 0, until: 1 })
        if (statuses[status].kind !== (to === 'own' ? 'buff' : 'debuff')) priced.add(relic.id)
        if (to === 'foe') expect(statuses[status].family).not.toBe('行動')
      }
      expect(relicText(relic, relic.per && 1)).toMatch(/^(?!.*(undefined|NaN|。。)).+。$/)
    }
    expect([...priced]).toEqual(['gauntlet', 'pillow'])
    expect(new Set(relics.map(({ id }) => id)).size).toBe(relics.length)
    expect(new Set(relics.map(({ name }) => name)).size).toBe(relics.length)
    expect(new Set(relics.map(relicText)).size).toBe(relics.length)
    const told = (id: string) => relicText(getRelic(id))
    expect(told('powder')).toMatch(/^毎周、4人目が動く前に「ためる」（1回）が付きます。/)
    expect(told('curtain')).toMatch(/^毎周、最後の味方が動く前に「ためる」（3回）が付きます。/)
    expect(told('fang')).toMatch(/^毎周の始めに敵に「毒」（14）が付きます。/)
    expect(told('ring')).toBe(
      '開戦時に「力」（6、永続）が付きます。攻撃1発ごとの威力に力の数を足します。'
    )
    expect(told('blanket')).toBe('休息で回復するHPが、最大HPの30%増えます。')
    expect(told('candle')).toBe('最大HPが120増えます。休息で回復するHPが、最大HPの30%減ります。')
    expect(told('door')).toMatch(/^1周目の始めに「障壁」/)
    expect(told('liquor')).toMatch(/^2周目からは毎周の始めに「ためる」/)
    expect(told('relay')).toMatch(/^毎周、偶数番目の味方が動く前に「残響」/)
    expect(told('strap')).toMatch(/^毎周、「耐久」の役割の味方が動く前に「障壁」/)
    expect(told('fetter')).toMatch(/^毎周、3人目が動く前に、味方のHPが50%以下なら「加速」/)
    expect(told('report')).toMatch(
      /^毎周、最後から3人目が動く前に、敵に毒か猛毒か出血があれば「ためる」/
    )
    expect(told('crest')).toMatch(/^毎周、奇数番目の味方が動く前に、味方に障壁があれば「力」/)
    expect(told('regicide')).toMatch(/^ボスとの戦いでは、開戦時に「力」/)
    // Neither when they come nor what they do is told twice.
    expect(told('chisel')).toMatch(
      /^毎周の始めに「貫通」（8人分）が付きます。.+。「必中」（8人分）も付きます。/
    )
    expect(told('gauntlet')).toMatch(/敵に「力」（2、永続）も付きます。$/)
    expect(relicText(getRelic('laurel'), 2)).toBe(
      '倒したボス1体につき、最大HPが50増えます（今は2体）。'
    )
  })

  it('offers three relics of use to the party, even to one that fights all the way', () => {
    const offered = new Set<string>()
    for (const seed of seeds(60))
      for (const kind of ['fight', 'elite', 'scout'] as const)
        for (const { trek, step } of walk(seed, kind)) {
          if (step !== 'relic') continue
          const offers = relicOffers(trek)
          expect(relicOffers({ ...trek })).toEqual(offers)
          expect(new Set(offers.map(({ id }) => id)).size).toBe(
            trek.relics.includes('keys') ? 4 : 3
          )
          for (const relic of offers) {
            expect(trek.relics).not.toContain(relic.id)
            expect(isUseful(trek, relic)).toBe(true)
            offered.add(relic.id)
          }
        }
    expect(offered.size).toBe(relics.length)
  })

  it('offers nothing for what will not come any more', () => {
    const left = (id: string, row: number) =>
      seeds(30).filter((seed) => isUseful(runTo(row, seed), getRelic(id))).length
    for (const id of ['blanket', 'candle', 'soup', 'flask', 'goblet', 'orb', 'keys']) {
      expect(left(id, 5), id).toBe(30)
      expect(left(id, ROWS - 1), id).toBe(0)
    }
    // What counts something is of use as long as there is any of it, or more to come.
    const last = runTo(ROWS - 1, 1, 'scout')
    expect(isUseful(last, getRelic('laurel'))).toBe(true)
    expect(isUseful(last, getRelic('pelt'))).toBe(false)
    expect(isUseful(runTo(0), getRelic('pelt'))).toBe(true)
  })

  it('knows who a relic is of use to', () => {
    const useful = (id: string, ...party: string[]) => suits(getRelic(id), party)
    expect(useful('plume', 'warrior')).toBe(true)
    expect(useful('notes', 'warrior', 'priest')).toBe(false)
    expect(useful('notes', 'pyromancer')).toBe(true)
    expect(useful('twins', 'warrior')).toBe(false)
    expect(useful('twins', 'warrior', 'priest')).toBe(true)
    expect(useful('curtain', 'warrior')).toBe(true)
    expect(useful('relay', 'warrior')).toBe(false)
    expect(useful('relay', 'warrior', 'priest')).toBe(true)
    expect(useful('strap', 'warrior', 'pyromancer')).toBe(false)
    expect(useful('baton', 'warrior', 'pyromancer')).toBe(true)
    // What another relic brings about counts as well.
    const given = (id: string, party: string[], ...carried: string[]) =>
      suits(getRelic(id), party, carried.map(getRelic))
    const four = ['warrior', 'monk', 'samurai', 'lancer']
    expect(given('mud', four)).toBe(false)
    expect(given('mud', four, 'fang')).toBe(true)
    expect(given('scales', ['warrior'], 'plate')).toBe(false)
    expect(given('scales', ['warrior'], 'balm')).toBe(true)
    // Nobody has a weapon to change.
    expect(given('scales', ['pyromancer'], 'balm')).toBe(false)
  })

  it('sends out four whom nobody chose: one to strike, one to defend, one to help and one to harm', () => {
    const seen = new Set<string>()
    const met = new Set<string>()
    for (const seed of seeds(300)) {
      const trek = newTrek(seed)
      const four = founders(trek)
      expect(founders({ ...trek })).toEqual(four)
      const [striker, ...others] = four.map((id) => getUnit(id).role)
      expect(natures).toContain(striker)
      expect(others.slice(0, 2)).toEqual(['guard', 'boost'])
      expect(['trick', 'venom']).toContain(others[2])
      expect(others).toHaveLength(3)
      for (const role of [striker, others[2]]) met.add(role)
      for (const id of four) seen.add(id)
    }
    expect([...met].sort()).toEqual([...natures, 'trick', 'venom'].sort())
    expect(seen.size).toBeGreaterThan(190)
  })

  it('lets one of twelve go with them: some who strike with each nature and two of every other role', () => {
    for (const seed of seeds(200)) {
      const trek = newTrek(seed)
      const four = founders(trek)
      const ids = aspirants(trek)
      expect(aspirants({ ...trek })).toEqual(ids)
      expect(new Set([...ids, ...four]).size).toBe(12 + 4)
      const cast = castOf(ids)
      expect(natures.map((nature) => cast[nature]).sort()).toEqual([1, 1, 2])
      expect(shared(four)).toEqual([natures.find((nature) => cast[nature] > 1)])
      expect(helpers.map((role) => cast[role])).toEqual([2, 2, 2, 2])
    }
  })

  /** Everyone who ever offers to come, at the start or on the way. */
  const offered = new Set(
    Array.from({ length: 300 }, (_, seed) => [
      ...founders(newTrek(seed)),
      ...aspirants(newTrek(seed)),
      ...recruits(runToStep('recruit', 0, seed, 'scout'))
    ]).flat()
  )

  it('leaves at home whoever grows with every bit of HP lost', () => {
    const grows = units.filter(({ ops }) =>
      ops.some((op) => op.do === 'hit' && op.scale?.by === 'lost')
    )
    expect(grows.map(({ id }) => id)).toEqual(['gladiator'])
    expect(offered).not.toContain('gladiator')
  })

  it('leaves at home whoever leaves little or nothing of the blows of the enemy', () => {
    // A blow every turn, with each nature in turn. One of those left at home needs a wet enemy.
    const acts = natures.map(
      (nature): EnemyAct => ({
        name: '攻撃',
        wait: 1,
        spell: nature === 'magic',
        ops: [hit(50, { nature })]
      })
    )
    const forms = [{ name: '的', art: 'slime', hp: 1e6, start: { wet: 9 }, acts }]
    const idle: Skill = { ops: [], spell: false }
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
    expect(foiling).toHaveLength(24)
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
    // 26 who foil blows, three who would wait in vain and one who grows with every bit of HP lost.
    expect(offered.size).toBe(units.length - 30)
    // All of them can be there from the start.
    const first = new Set(Array.from({ length: 300 }, (_, seed) => aspirants(newTrek(seed))).flat())
    expect(first).toEqual(offered)
  })

  it('lines up whoever was chosen behind the four', () => {
    const trek = newTrek(3)
    const [id] = aspirants(trek)
    const party = [...founders(trek), id]
    const chosen = onwards(muster(trek, id), 'fight')
    expect(trekStep(chosen)).toBe('fight')
    expect(trekStage(chosen)).toMatchObject({ pool: party, first: party, pick: FOUNDERS })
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

  it('draws every enemy sooner or later, and nobody meets the same one twice', () => {
    const [seen, ends] = [new Set<string>(), new Set<string>()]
    for (const seed of seeds(300)) {
      const map = trekMap(seed)
      /** Whoever can have been met on the way to each spot of a row. */
      let met = map[0].map(() => new Set<string>())
      map.forEach((spots, row) => {
        spots.forEach(({ foe = '' }, lane) => {
          expect(met[lane].has(foe)).toBe(false)
        })
        met = (map[row + 1] ?? []).map((_, to) => {
          const from = spots.flatMap(({ foe, exits }, lane) =>
            exits.includes(to) ? [...met[lane], ...(foe ? [foe] : [])] : []
          )
          return new Set(from)
        })
        const fights = spots.filter(({ kind }) => kind === 'fight' || kind === 'elite')
        for (const { foe = '' } of fights) {
          seen.add(foe)
          const pack = packs.find((item) => foe in item.foes)
          expect(pack && pack.from <= row && row <= pack.to).toBe(true)
        }
        expect(new Set(fights.map(({ foe }) => foe)).size).toBe(fights.length)
        // Without a difference there would be nothing to choose by where the way forks.
        spots.forEach((_, lane) => {
          const near = spots.slice(lane, lane + 3).flatMap(({ foe }) => foe ?? [])
          expect(new Set(near.map(weaknessOf)).size).toBe(near.length)
        })
        if (spots[0].kind === 'boss') ends.add(spots[0].foe)
      })
    }
    expect(seen.size).toBe(packs.flatMap(({ foes }) => Object.keys(foes)).length)
    expect([...ends].sort()).toEqual(Object.keys(bosses).sort())
  })

  it('gives every enemy one nature to fear, in all its forms and as on its stage', () => {
    const feared: Record<string, number> = {}
    const mixed: string[] = []
    for (const { from, foes } of packs)
      for (const id of Object.keys(foes)) {
        const weakness = weaknessOf(id)
        for (const { weak } of borrowedFoe(id, from).forms) expect(weak).toEqual([weakness])
        const forms = stages.find((stage) => stage.id === id)?.battle.forms ?? []
        const own = new Set(forms.flatMap(({ weak = [] }) => weak))
        if (own.size > 1) mixed.push(id)
        else if (own.size) expect([...own], id).toEqual([weakness])
        feared[weakness] = (feared[weakness] ?? 0) + 1
      }
    // On its stage each of the three heads fears another.
    expect(mixed).toEqual(['3-8'])
    // None of them is a better bet than the others before the map is seen.
    expect(Object.keys(feared).sort()).toEqual([...natures].sort())
    expect(Math.max(...Object.values(feared)) - Math.min(...Object.values(feared))).toBeLessThan(2)
  })

  type Meeting = { id: string; row: number; rank: Rank }
  /** Every enemy, in the first and the last row it can be met in. */
  const meetings: Meeting[] = [
    ...packs.flatMap(({ from, to, foes }) =>
      Object.keys(foes).flatMap((id) =>
        [from, to].map((row) => ({ id, row, rank: 'fight' as const }))
      )
    ),
    ...Object.keys(bosses).flatMap((id) =>
      BOSS_ROWS.map((row) => ({ id, row, rank: 'boss' as const }))
    )
  ]
  /** The same where they are much stronger. */
  const elites: Meeting[] = packs.flatMap(({ from, to, foes }) =>
    Object.keys(foes).flatMap((id) =>
      [Math.max(from, 3), to - 1].map((row) => ({ id, row, rank: 'elite' as const }))
    )
  )

  it('leaves no enemy without a blow of its own', () => {
    for (const { id, row, rank } of meetings)
      for (const { acts } of borrowedFoe(id, row, rank).forms)
        expect(acts.some(({ ops }) => attacks(ops))).toBe(true)
  })

  it('begins gently and adds more of the HP in every act', () => {
    for (let row = 0; row <= bossRow(0); row++) expect(burden(row)).toBe(1)
    // Row by row, and by more each time. There is no step that a party could not see coming.
    const grown = Array.from({ length: ROWS - LEGS }, (_, i) => bossRow(0) + i).map(
      (row) => burden(row + 1) / burden(row)
    )
    expect(grown[0]).toBeGreaterThan(1)
    expect(grown).toEqual([...grown].sort((a, b) => a - b))
    expect(burden(bossRow(2)) / burden(bossRow(1))).toBeGreaterThan(burden(bossRow(1)))
  })

  it('makes a boss of someone stronger than the others around', () => {
    const whole = (id: string, row: number, rank?: Rank) =>
      borrowedFoe(id, row, rank).forms.reduce((sum, { hp }) => sum + hp, 0)
    for (const id of Object.keys(bosses)) {
      const [first, last] = BOSS_ROWS.map((row) => whole(id, row, 'boss'))
      expect(last).toBeGreaterThan(first)
      expect(last).toBeGreaterThan(whole(id, BOSS_ROWS[1] - 1))
    }
  })

  it('strikes harder from row to row, but never ends a run in the first round', () => {
    // On the stage 26 against 24 HP, here against 20.
    expect(borrowedFoe('1-3', 0).forms[0].acts[0].ops).toEqual([{ do: 'hit', power: 22 }])
    const tolls = [0, 9, 19, 29].map((row) => trekStage(runTo(row)).battle.toll)
    expect(tolls).toEqual([22, 34, 47, 60])
    // Without any defence, from full HP, with as many as there can be by then.
    for (const { id, row, rank } of [...meetings, ...elites]) {
      const trek = { ...runTo(row), relics: [] }
      const line: Skill[] = Array(trek.order.length).fill({ ops: [], spell: false })
      for (const form of borrowedFoe(id, row, rank).forms) {
        const battle = battleAgainst(trek, [{ ...form, hp: 1e6 }], row)
        expect(simulate({ ...battle, hurt: 0 }, line).end, `${rank} ${id} in row ${row}`).toBe(
          'paused'
        )
      }
    }
  })

  // Some parties are out of luck, but no enemy may be a wall. These took anyone who offered to come
  // and the first way on without a thought. A tenth of them must still get past.
  it.each([...meetings, ...elites])('leaves a way past the $rank of $id in row $row', (meeting) => {
    const { id, row, rank } = meeting
    const random = randomFrom(9)
    const { forms } = borrowedFoe(id, row, rank)
    // Fewer parties than this say more about their luck than about the enemy.
    const parties = 60
    const enough = parties / 10
    let beaten = 0
    for (let seed = 0; seed < parties && beaten < enough; seed++) {
      const trek = strollers(row)[seed]
      // Whoever has not won by then never will.
      const battle = { ...battleAgainst({ ...trek, hurt: 0 }, forms, row), rounds: 8 }
      // Before each round they weigh some orders against the last one, and take what does most harm.
      const past: Skill[][] = []
      while (past.length < battle.rounds) {
        const fresh = Array.from({ length: 40 }, () =>
          shuffled(trek.party, trek.order.length, random).map(getUnit)
        )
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
    expect(beaten).toBe(enough)
  })

  it('has a face for every enemy', () => {
    for (const { id, row, rank } of meetings)
      for (const { art } of borrowedFoe(id, row, rank).forms) expect(foeFaces[art]).toBeDefined()
  })
})

describe('buff-de-buff insights', () => {
  const ideas = (trek: Trek) => lineAhead(trek).flatMap(({ becomes }) => (becomes ? [becomes] : []))
  /** At a battle with someone about to have a flash of insight. */
  const bright = (many: number, row = 0) => {
    for (let seed = 0; ; seed++) {
      const trek = runTo(row, seed, 'scout')
      if (ideas(trek).length === many) return trek
    }
  }
  const fought = (trek: Trek) =>
    simulate(
      trekStage(trek).battle,
      lineAhead(trek),
      true,
      trek.past.map((line) => line.map(getUnit))
    )

  it('come to one of twenty who act, and to two in a battle at most', () => {
    let acted = 0
    let sparked = 0
    const inBattle = new Set<number>()
    for (const seed of seeds(300)) {
      let trek = runTo(3, seed)
      for (let round = 0; round < 6; round++) {
        const before = trek.party.filter(isGrown)
        const line = lineAhead(trek)
        // Another look at the same round never rolls again.
        expect(lineAhead(trek)).toEqual(line)
        const ids = trek.order.filter((_, i) => line[i].becomes)
        expect(ids.some(isGrown)).toBe(false)
        if (trek.sparks < INSIGHTS) {
          acted += trek.order.length - before.length
          sparked += ids.length
        } else expect(ids).toEqual([])
        trek = hold(learn(trek, ids))
      }
      inBattle.add(trek.sparks)
      expect(trek.party.filter(isGrown)).toHaveLength(trek.sparks)
      // The next battle brings new chances.
      expect(win(trek).sparks).toBe(0)
      expect(win(trek).party).toEqual(trek.party)
    }
    expect(sparked / acted).toBeGreaterThan(0.04)
    expect(sparked / acted).toBeLessThan(0.06)
    expect([...inBattle].sort()).toEqual([0, 1, INSIGHTS])
  })

  it('stay with whoever had one, and only with them', () => {
    const trek = bright(1, 4)
    const ids = inspired(trek, fought(trek))
    expect(ids.map((id) => getUnit(`${id}+`))).toEqual(ideas(trek))
    const wiser = hold(learn(trek, ids))
    const at = trek.order.indexOf(ids[0])
    expect(wiser.order).toEqual(trek.order.map((id, i) => (i === at ? `${id}+` : id)))
    expect(wiser.party.filter(isGrown)).toEqual([`${ids[0]}+`])
    // The round is fought anew before the next one, and has to come out the same.
    const again = simulate(
      trekStage(trek).battle,
      wiser.order.map(getUnit),
      true,
      wiser.past.map((line) => line.map(getUnit))
    )
    const [then, now] = [fought(trek), again].map(({ log }) => log[trek.order.length - 1].after)
    expect(now).toEqual(then)
    // Nobody they know asks to join them.
    for (const id of recruits({ ...runToStep('recruit', 2, 1, 'scout'), party: wiser.party }))
      expect(wiser.party.map(rootOf)).not.toContain(id)
  })

  it('pass by whoever the battle does not wait for', () => {
    const trek = bright(1)
    const result = fought(trek)
    const spark = result.log.findIndex(({ events }) => events.some(({ type }) => type === 'spark'))
    expect(spark).toBeGreaterThanOrEqual(0)
    expect(inspired(trek, { log: result.log.slice(0, spark) })).toEqual([])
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
  const idle: Skill = { ops: [], spell: false }
  const hpBy = (battle: Battle, order: Skill[]) =>
    simulate(battle, order, true).log.map(({ after }) => after.hp[US])

  it('lands at the end of each round and leaves the last to the final strike', () => {
    expect(hpBy(fight(), [idle, idle])).toEqual([200, 180, 180, 160, 160, 0])
    expect(hpBy(fight({ hurt: 50 }), [idle, idle])).toEqual([150, 130, 130, 110, 110, 0])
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
      expect(strikes).toHaveLength(Math.floor(rounds / 2) + 1)
    }
    expect(simulate({ ...endless, hp: 40 }, [idle], false, [[idle]]).end).toBe('fell')
  })

  it('adds a shot to every attack of the enemy every second round, and to nothing else', () => {
    const act = (ops: Op[]) => ({ name: '技', wait: 1, spell: false, ops })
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
      [2, undefined, undefined],
      [3, 2, 2]
    ])
    expect(shown[2][0].foe?.move.act.ops).toEqual([
      hit(3, { times: 3 }),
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
    expect(log.map(({ after }) => after.hp[US])).toEqual([200, 200, 180])
  })

  it('is a blow like any other', () => {
    expect(hpBy(fight({ start: { guard: 9 } }), [idle, idle])[1]).toBe(190)
    expect(hpBy(fight({ start: { barrier: 15 } }), [idle, idle])[1]).toBe(195)
    expect(hpBy(fight({ forms: [foe([], { stun: 1 })] }), [idle, idle])[1]).toBe(200)
  })

  it('takes the place of a move and leaves the clock of the enemy alone', () => {
    const blow = { name: '一打', wait: 3, spell: false, ops: [hit(1)] }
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

describe('buff-de-buff boons', () => {
  const idle: Skill = { ops: [], spell: false }
  const line = [idle, idle, idle]
  const battle = (boons: Battle['boons'], more: Partial<Battle> = {}): Battle => ({
    hp: 200,
    rounds: Infinity,
    forms: [{ name: '的', art: 'slime', hp: 9999, acts: [] }],
    boons,
    ...more
  })
  /** What is in effect as each turn begins, over two rounds. */
  const seen = (fight: Battle, team: typeof US | typeof FOE, status: StatusId) =>
    simulate(fight, line, true, [line]).log.map(
      ({ effects }) => effects[0].before[team][status] ?? 0
    )

  it('come back in every round, at their place in the line', () => {
    const first = battle([{ at: 0, to: 'own', status: 'charge', n: 1 }])
    // Nobody strikes, so it is still there when the next one comes.
    expect(seen(first, US, 'charge')).toEqual([1, 1, 1, 2, 2, 2])
    const last = battle([{ at: -1, to: 'own', status: 'charge', n: 1 }])
    expect(seen(last, US, 'charge')).toEqual([0, 0, 1, 1, 1, 2])
    // Their turns run from the one they come in.
    const two = battle([{ at: 1, to: 'own', status: 'might', n: 2 }])
    expect(seen(two, US, 'might')).toEqual([0, 2, 1, 0, 2, 1])
    const marked = battle([{ at: 0, to: 'foe', status: 'vulnerable', n: 1 }])
    expect(seen(marked, FOE, 'vulnerable')).toEqual([1, 0, 0, 1, 0, 0])
    // With too few in line there is nobody to get them.
    expect(seen(battle([{ at: 3, to: 'own', status: 'charge', n: 1 }]), US, 'charge')).toEqual(
      Array(6).fill(0)
    )
  })

  it('help the one who acts there, and only that one', () => {
    const blow = getUnit('warrior')
    const dealt = (at: number) =>
      simulate(
        battle([{ at, to: 'own', status: 'charge', n: 1 }]),
        [blow, idle, blow],
        true
      ).log.map(({ events }) =>
        events.reduce((sum, e) => sum + (e.type === 'hit' && e.team === FOE ? e.amount : 0), 0)
      )
    expect(dealt(0)).toEqual([36, 0, 12])
    expect(dealt(-1)).toEqual([12, 0, 36])
  })

  it('come in some of the rounds only', () => {
    const rounds = (terms: Partial<Boon>) =>
      simulate(battle([{ at: 0, to: 'own', status: 'strength', n: 1, ...terms }]), line, true, [
        line,
        line,
        line
      ]).log.map(({ effects }) => effects[0].before[US].strength ?? 0)
    const each = (...n: number[]) => n.flatMap((n) => [n, n, n])
    expect(rounds({})).toEqual(each(1, 2, 3, 4))
    expect(rounds({ until: 1 })).toEqual(each(1, 1, 1, 1))
    expect(rounds({ from: 2 })).toEqual(each(0, 1, 2, 3))
    expect(rounds({ from: 2, until: 3 })).toEqual(each(0, 1, 2, 2))
  })

  it('come before every other one, or before everyone of a role', () => {
    const boon = (at: Boon['at']) => battle([{ at, to: 'own', status: 'strength', n: 1 }])
    expect(seen(boon('odd'), US, 'strength')).toEqual([1, 1, 2, 3, 3, 4])
    expect(seen(boon('even'), US, 'strength')).toEqual([0, 1, 1, 1, 2, 2])
    const party = ['priest', 'warrior', 'monk'].map(getUnit)
    const standing = (role: string) =>
      simulate(boon({ role }), party, true).log.map(
        ({ effects }) => effects[0].before[US].strength ?? 0
      )
    expect(standing('physical')).toEqual([0, 1, 2])
    expect(standing(party[0].role)).toEqual([1, 1, 1])
    expect(standing('venom')).toEqual([0, 0, 0])
  })

  it('may ask how the battle stands, each time anew', () => {
    const boon = (when: Boon['when'], more: Partial<Battle> = {}) =>
      battle([{ at: 'odd', to: 'own', status: 'strength', n: 1, when }], more)
    const weary = { is: 'hpAtMost', on: 'own', percent: 50 } as const
    expect(seen(boon(weary), US, 'strength')).toEqual([0, 0, 0, 0, 0, 0])
    expect(seen(boon(weary, { hurt: 100 }), US, 'strength')).toEqual([1, 1, 2, 3, 3, 4])
    // The blow at the end of the first round brings it about.
    expect(seen(boon(weary, { hurt: 90, toll: 20 }), US, 'strength')).toEqual([0, 0, 0, 1, 1, 2])
    const ill: Boon['when'] = { is: 'has', on: 'foe', any: ['poison', 'bleed'] }
    expect(seen(boon(ill), US, 'strength')).toEqual([0, 0, 0, 0, 0, 0])
    const forms = [{ name: '的', art: 'slime', hp: 9999, start: { poison: 2 }, acts: [] }]
    expect(seen(boon(ill, { forms }), US, 'strength')).toEqual([1, 1, 1, 1, 1, 1])
  })

  it('light a fuse that goes off on time, whoever adds to it', () => {
    /** The blasts of one round, in which only one of eight does anything. */
    const blasts = (id: string, who = idle, at = 0) =>
      simulate(
        battle(getRelic(id).boons),
        Array.from({ length: 8 }, (_, i) => (i === at ? who : idle)),
        true
      ).log.flatMap(({ events }, i) =>
        events.flatMap((e) => (e.type === 'hurt' ? [[i + 1, e.by, e.amount]] : []))
      )
    const [bomber, reaper] = ['bomber', 'reaper'].map(getUnit)
    expect(blasts('fuse')).toEqual([[3, 'bomb', 80]])
    expect(blasts('fuse', bomber)).toEqual([[3, 'bomb', 96]])
    // Whoever waits for the blast lays another bomb.
    expect(blasts('fuse', bomber, 3)).toEqual([
      [3, 'bomb', 80],
      [8, 'bomb', 80]
    ])
    expect(blasts('epitaph')).toEqual([[4, 'doom', 4999]])
    expect(blasts('epitaph', reaper)).toEqual([[4, 'doom', 5999]])
  })

  it('are turned away like whatever a skill brings', () => {
    const poison = { at: 0, to: 'foe', status: 'poison', n: 6 } as const
    const immune = [{ name: '的', art: 'slime', hp: 9999, start: { immunity: 1 }, acts: [] }]
    const poisoned = seen(battle([poison], { forms: immune }), FOE, 'poison')
    expect(poisoned.slice(0, 3)).toEqual([0, 0, 0])
    expect(poisoned[3]).toBe(6)
  })

  it('show on the cards before the battle', () => {
    const relic = battle([{ at: 1, to: 'own', status: 'charge', n: 1 }])
    const [round] = battleTimeline(relic, ['priest', 'warrior', 'wizard']).rounds
    const marks = lineupCards(round, 3).map(
      (card) => card.kind === 'ally' && card.effects?.marks.some(({ id }) => id === 'charge')
    )
    expect(marks).toEqual([false, true, false])
  })
})

describe('buff-de-buff trek save', () => {
  afterEach(() => vi.unstubAllGlobals())

  /** A battle whose first round decides nothing, with someone left on the bench. */
  function pausedTrek() {
    for (let seed = 0; ; seed++) {
      const trek = runTo(17, seed, 'scout')
      const line = trek.order.map(getUnit)
      // With the feather nobody passes out below.
      if (trek.party.length === line.length || trek.relics.includes('feather')) continue
      if (simulate(trekStage(trek).battle, line).end === 'paused') return hold(trek)
    }
  }

  const stored = (trek: Trek) => ({ ...trek, most: maxHp(trek) })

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
    const steps = [
      newTrek(5),
      anyParty(newTrek(5)),
      runTo(0),
      settle(runTo(3), { won: true, hp: 7 }),
      runToStep('relic', 12),
      runToStep('route', 12),
      runToStep('recruit', 12, 1, 'scout'),
      runTo(ROWS - 1)
    ]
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
      expect(back({ ...trek, hurt: 0, most: now })).toEqual(trek)
      // As long as any HP was left the run goes on, though it was more than there is now.
      expect(back({ ...trek, hurt: 2 * now - 1, most: 2 * now })).toEqual({
        ...trek,
        hurt: now - 1
      })
      expect(back({ ...trek, hurt: 2 * now, most: 2 * now })).toBeUndefined()
      expect(back({ ...trek, hurt: 30, most: 5 * now })).toEqual({ ...trek, hurt: 6 })
      expect(back({ ...trek, hurt: 30, most: now })).toEqual({ ...trek, hurt: 30 })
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
      store.set('buff-de-buff-trek', JSON.stringify({ ...stored(next), past }))
      expect(readTrek()).toEqual({ ...next, past: [] })
    }
    // Everyone has passed out by now.
    writeTrek({ ...next, hurt: maxHp(next) - 1 })
    expect(readTrek()?.past).toEqual([])
  })

  it('resumes with every flash of insight, but not with more of them', () => {
    const store = stubStorage()
    const start = pausedTrek()
    const lastRound = (trek: Trek) => {
      const past = trek.past.map((line) => line.map(getUnit))
      return simulate(trekStage(trek).battle, trek.order.map(getUnit), false, past)
    }
    // One in the first round and one in the second.
    const [once, twice] = seeds(99)
      .map((seed) => runTo(17, seed, 'scout'))
      .map((trek) => {
        const [first, second] = trek.order
        const once = learn(trek, [first])
        return [once, learn(hold(once), [second])]
      })
      .filter((rounds) => rounds.every((trek) => lastRound(trek).end === 'paused'))[0]
      .map(hold)
    const [first, second] = once.order.map(rootOf)
    expect(twice.past.map((line) => line.slice(0, 2))).toEqual([
      [`${first}+`, second],
      [`${first}+`, `${second}+`]
    ])
    for (const trek of [once, twice]) {
      writeTrek(trek)
      expect(readTrek()).toEqual(trek)
    }
    // From before there were any.
    store.set('buff-de-buff-trek', JSON.stringify({ ...stored(start), sparks: undefined }))
    expect(readTrek()).toEqual(start)
    for (const sparks of ['x', -1, 0.5, null]) {
      store.set('buff-de-buff-trek', JSON.stringify({ ...stored(start), sparks }))
      expect(readTrek()?.sparks).toBe(0)
    }
  })

  it('does not resume a run that has ended', () => {
    stubStorage()
    writeTrek(win(runTo(ROWS - 1)))
    expect(readTrek()).toBeUndefined()
    writeTrek(lose(runTo(4)))
    expect(readTrek()).toBeUndefined()
  })

  it.each([
    null,
    3,
    {},
    { ...stored(newTrek(1)), row: 1 },
    { ...stored(newTrek(1)), path: undefined },
    { ...stored(newTrek(1)), path: [2] },
    { ...stored(newTrek(1)), path: [0, 0] },
    { ...stored(runTo(2)), party: [] },
    { ...stored(runTo(2)), row: -1 },
    { ...stored(runTo(2)), row: 1.5 },
    { ...stored(runTo(2)), party: ['warrior'] },
    { ...stored(runTo(2)), party: [...runTo(2).party, 'warrior', 'priest'] },
    { ...stored(runTo(2)), party: null },
    { ...stored(runTo(2)), path: runTo(2).path.slice(0, -2) },
    { ...stored(runTo(2)), path: ['0', '0', '0'] },
    // From when three set out.
    { ...stored(runTo(0)), party: runTo(0).party.slice(1), order: runTo(0).order.slice(1) },
    // From when a run was ten battles in a row.
    { ...stored(runTo(2)), row: undefined, won: 2 },
    { ...stored(runTo(2)), hurt: undefined },
    { ...stored(runTo(2)), hurt: -1 },
    { ...stored(runTo(2)), hurt: maxHp(runTo(2)) },
    { ...stored(runTo(2)), most: undefined },
    { ...stored(runTo(2)), most: 0 },
    { ...stored(runTo(2)), most: 'all' },
    { ...stored(runTo(2)), relics: ['ring', 'cup', 'nail', 'gate'] }
  ])('starts over from a broken record: %j', (value) => {
    stubStorage(value)
    expect(readTrek()).toBeUndefined()
  })

  it('lets a relic that is no more be chosen again', () => {
    const trek = { ...runTo(4), relics: [] }
    stubStorage({ ...stored(trek), relics: ['clock'] })
    const back = readTrek()
    expect(back).toEqual(trek)
    expect(back && trekStep(back)).toBe('relic')
  })

  it('puts everyone back in line when the stored order does not fit the party', () => {
    const trek = runTo(2)
    stubStorage({ ...stored(trek), order: ['warrior', 'warrior', 'nobody'] })
    expect(readTrek()?.order).toEqual(trek.party)
  })
})

it('opens the trek from its link', () => {
  expect(viewForHash('#trek', emptySave)).toEqual({ at: 'trek', chapter: 0 })
})
