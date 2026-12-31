import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { skillText } from '#/lib/buff-de-buff/describe'
import { enemyArts, enemyUrl } from '#/lib/buff-de-buff/enemy-art'
import {
  attacks,
  type Battle,
  FOE,
  finalStrike,
  type Op,
  previewEffects,
  type Skill,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import { foeLore } from '#/lib/buff-de-buff/foe-lore'
import { foeTurns } from '#/lib/buff-de-buff/foe-turns'
import { dropTarget, reorder } from '#/lib/buff-de-buff/lineup'
import { decodeLine, encodeLine, stageProgress } from '#/lib/buff-de-buff/save'
import { chapters, stages } from '#/lib/buff-de-buff/stages'
import { paintStatus } from '#/lib/buff-de-buff/status-art'
import { statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { paintUnit } from '#/lib/buff-de-buff/unit-art'
import { gain, getUnit, heal, hit, inflict, ofRole, roles, units } from '#/lib/buff-de-buff/units'
import solutions from './fixtures/buff-de-buff-solutions.json'

const skill = (...ops: Op[]): Skill => ({ ops, magic: false })
const spell = (...ops: Op[]): Skill => ({ ops, magic: true })
const idle = skill()
const dummy = (hp = 1000, rest: Partial<Battle['forms'][0]> = {}): Battle => ({
  hp: 100,
  rounds: 1,
  forms: [{ name: '的', art: 'slime', hp, acts: [], ...rest }]
})
const dealt = (order: Skill[], battle = dummy()) => simulate(battle, order).dealt

describe('buff-de-buff rules', () => {
  it('only helps attacks that come after the boost', () => {
    const [warrior, priest, wizard] = ['warrior', 'priest', 'wizard'].map(getUnit)
    expect(dealt([priest, wizard, warrior])).toBe(48)
    expect(dealt([priest, warrior, wizard])).toBe(24)
    expect(dealt([warrior, priest, wizard])).toBe(12)
  })

  it('adds before it multiplies', () => {
    expect(dealt([skill(gain('strength', 3)), skill(gain('might', 3)), skill(hit(5))])).toBe(16)
  })

  it('counts a boost down only from the turn after it was given', () => {
    const swing = skill(hit(10))
    expect(dealt([skill(gain('might', 3)), swing, swing, swing, swing])).toBe(70)
  })

  it('spends "next attack" on a whole skill, but evasion and barriers on each hit', () => {
    const flurry = skill(hit(2, { times: 3 }))
    expect(dealt([skill(gain('charge', 1)), flurry, flurry])).toBe(24)
    expect(dealt([flurry], dummy(100, { start: { evade: 2 } }))).toBe(2)
    expect(dealt([flurry], dummy(100, { start: { barrier: 3 } }))).toBe(3)
  })

  it('treats an enchanted blade as both physical and elemental', () => {
    const order = [gain('boltblade', 3), gain('might', 3), gain('arcana', 3), hit(5)]
    expect(dealt(order.map((op) => skill(op)))).toBe(20)
  })

  it('ticks poison from the next turn, and vulnerability doubles it', () => {
    expect(dealt([skill(inflict('poison', 5)), idle, idle])).toBe(9)
    expect(dealt([skill(inflict('vulnerable', 9), inflict('poison', 5)), idle, idle])).toBe(18)
  })

  it('freezes everything a stopped side carries', () => {
    const swing = skill(hit(10))
    const order = [gain('might', 2), gain('stop', 2)].map((op) => skill(op))
    // The buff keeps both of its turns: one is not lost on the turn time stops.
    expect(dealt([...order, swing, swing, swing, swing, swing])).toBe(90)
  })

  it('reflects spells, not blades', () => {
    const mirror = dummy(100, { start: { reflect: 1 } })
    const bolt = spell(hit(10, { element: 'bolt' }))
    expect(previewEffects(mirror, [bolt])[0].after.hp).toEqual([90, 100])
    expect(previewEffects(mirror, [skill(hit(10))])[0].after.hp).toEqual([100, 90])
  })

  it('turns healing into damage for the undead', () => {
    const healer = dummy(100, {
      acts: [{ name: '回復', wait: 1, magic: true, ops: [heal(30)] }]
    })
    expect(dealt([skill(inflict('undead', 3)), idle], healer)).toBe(60)
  })

  it('loses the rest of an attack, and the debuffs, when a new form appears', () => {
    const battle = dummy(10)
    battle.forms.push({ name: '次', art: 'slime', hp: 50, acts: [] })
    const result = simulate(
      battle,
      [skill(inflict('vulnerable', 9)), skill(hit(10, { times: 4 }))],
      true
    )
    expect(result.dealt).toBe(10)
    expect(result.log[1].after).toMatchObject({
      form: 1,
      hp: [0, 50],
      statuses: [{ combo: 1 }, {}]
    })
  })

  it('lets the enemy act on schedule unless it is delayed, stunned or beaten first', () => {
    const club = dummy(100, { acts: [{ name: '棒', wait: 2, magic: false, ops: [hit(30)] }] })
    const hpAfterClub = (first: Skill) =>
      simulate(club, [first, idle, idle], true).log[1].after.hp[US]
    expect(hpAfterClub(idle)).toBe(70)
    expect(hpAfterClub(skill({ do: 'delay', n: 2 }))).toBe(100)
    expect(hpAfterClub(skill(inflict('stun', 1)))).toBe(100)
    expect(simulate(club, [idle, skill(hit(100)), idle])).toMatchObject({
      won: true,
      hp: 100,
      turns: 2
    })
  })

  it('counts a mutual fall as a win only if the enemy fell first', () => {
    const linked = [skill(gain('link', 5)), skill({ do: 'pay', n: 50 }, hit(200))]
    expect(simulate(dummy(200), linked).won).toBe(true)
    const thorny = dummy(1000, { start: { thorns: 200 } })
    expect(simulate(thorny, [skill(hit(5))])).toMatchObject({ won: false, end: 'fell' })
  })

  it('gives the same battle with and without a record', () => {
    for (const stage of stages) {
      const order = stage.first.map(getUnit)
      const { log, ...result } = simulate(stage.battle, order, true)
      expect(simulate(stage.battle, order)).toEqual({ ...result, log: [] })
      expect(log).toHaveLength(result.turns)
      expect(result.hp).toBe(0)
      expect(log.at(-1)?.after.hp[US]).toBe(0)
    }
  })
})

describe('buff-de-buff cast', () => {
  it('has 280 different jobs with different skills', () => {
    expect(units).toHaveLength(280)
    expect(new Set(units.map((unit) => unit.id)).size).toBe(units.length)
    expect(new Set(units.map((unit) => unit.name)).size).toBe(units.length)
    expect(new Set(units.map((unit) => skillText(unit.ops))).size).toBe(units.length)
  })

  it('gives every element enough ways to attack to fill a party on its own', () => {
    const attacksWith = (ops: Op[], element: string): boolean =>
      ops.some((op) => {
        if (op.do === 'if') return attacksWith([...op.then, ...op.else], element)
        // Following an element, or the weakness of the enemy, will do for any of them.
        return op.do === 'hit' && [element, 'last', 'weak'].some((own) => own === op.element)
      })
    for (const element of ['fire', 'ice', 'bolt', 'holy', 'dark']) {
      const casters = units.filter((unit) => attacksWith(unit.ops, element))
      expect(casters.length).toBeGreaterThanOrEqual(25)
    }
  })

  it('counts among the casters only those who attack', () => {
    expect(ofRole('spell').filter(({ ops }) => !attacks(ops))).toEqual([])
  })

  it('lists casters by element, and those who suit any element last', () => {
    const ids = ofRole('spell').map((unit) => unit.id)
    const at = (id: string) => ids.indexOf(id)
    const blocks = [
      ['pyromancer', 'firekeeper', 'firewalker'],
      ['cryomancer', 'icecarver', 'frostknight'],
      ['stormcaller', 'boltlancer'],
      ['paladin', 'lightkeeper', 'choirmaster'],
      ['warlock', 'stargazer', 'shadowstitcher'],
      ['windcaller', 'elementalist', 'mandalist', 'tuner']
    ].map((block) => block.map(at))
    expect(blocks.flat()).not.toContain(-1)
    for (const [i, block] of blocks.slice(1).entries())
      expect(Math.min(...block)).toBeGreaterThan(Math.max(...blocks[i]))
    // Nobody is lost or listed twice, and the other roles keep the order they joined in.
    const everyone = (Object.keys(roles) as (keyof typeof roles)[]).flatMap((role) => ofRole(role))
    expect(new Set(everyone)).toEqual(new Set(units))
    expect(everyone).toHaveLength(units.length)
    expect(ofRole('blade')).toEqual(units.filter((unit) => unit.role === 'blade'))
  })

  it('paints each ally with a look of their own', () => {
    const pictures = units.map((unit) => paintUnit(unit).data.join())
    expect(new Set(pictures).size).toBe(units.length)
  })

  it('gives every enemy, including each transformation, a distinct sprite', () => {
    const forms = stages.flatMap((stage) => stage.battle.forms)
    const art = forms.map((form) => form.art)
    expect(new Set(forms.map((form) => form.name)).size).toBe(forms.length)
    const sprites = art.map((id) => readFileSync(`src/lib/buff-de-buff/foes/${id}.png`, 'base64'))
    expect(new Set(sprites).size).toBe(forms.length)
    expect(art.sort()).toEqual([...enemyArts].sort())
    expect(new Set(art.map(enemyUrl)).size).toBe(forms.length)
  })

  it('tells a short tale of every enemy, including each transformation', () => {
    expect(Object.keys(foeLore).sort()).toEqual([...enemyArts].sort())
    const tales = Object.values(foeLore)
    expect(new Set(tales).size).toBe(tales.length)
    // They share a small window with the numbers, so each stays within a few lines.
    for (const tale of tales) expect(tale.length).toBeLessThanOrEqual(60)
  })

  it('knows where the face of every enemy is, including each transformation', () => {
    expect(Object.keys(foeFaces).sort()).toEqual([...enemyArts].sort())
    for (const [x, y, zoom] of Object.values(foeFaces)) {
      for (const middle of [x, y]) {
        expect(middle).toBeGreaterThan(0)
        expect(middle).toBeLessThan(100)
      }
      expect(zoom).toBeGreaterThanOrEqual(1)
    }
  })

  it('offers 64 buffs and 58 debuffs, all obtainable in battle', () => {
    expect(statusIds.filter((id) => statuses[id].kind === 'buff')).toHaveLength(64)
    expect(statusIds.filter((id) => statuses[id].kind === 'debuff')).toHaveLength(58)
    const granted = new Set<string>()
    for (const unit of units) {
      const { log } = simulate(dummy(), [unit], true)
      for (const side of log[0].after.statuses) {
        for (const id of Object.keys(side)) granted.add(id)
      }
    }
    for (const { battle } of stages) {
      for (const form of battle.forms) {
        for (const id of Object.keys(form.start ?? {})) granted.add(id)
        for (const op of form.acts.flatMap((act) => act.ops))
          if (op.do === 'give') granted.add(op.status)
      }
    }
    expect(statusIds.filter((id) => !granted.has(id))).toEqual([])
  })

  it('gives every status a distinct icon and name', () => {
    const icons = statusIds.map((id) => paintStatus(id).data)
    expect(icons.every((icon) => icon.some(Boolean))).toBe(true)
    expect(new Set(icons.map((icon) => icon.join())).size).toBe(statusIds.length)
    expect(new Set(statusIds.map((id) => statuses[id].name)).size).toBe(statusIds.length)
  })
})

describe('buff-de-buff stages', () => {
  it('introduces all jobs before the final stage and offers all 280 there', () => {
    expect(stages).toHaveLength(50)
    expect(new Set(stages.slice(0, -1).flatMap((stage) => stage.pool))).toEqual(
      new Set(units.map((unit) => unit.id))
    )
    expect(stages.at(-1)).toMatchObject({ pick: 10, chapter: chapters.length - 1 })
    expect(stages.at(-1)?.pool).toEqual(units.map((unit) => unit.id))
    expect(new Set(stages.map((stage) => stage.id)).size).toBe(stages.length)
  })

  it('never asks for more than 10 allies, or a choice from more than 30 before the final stage', () => {
    expect(stages.filter(({ pick }) => pick > 10)).toEqual([])
    expect(stages.slice(0, -1).filter(({ pool }) => pool.length > 30)).toEqual([])
  })

  it('leaves time for every move of a lone enemy before the last turn', () => {
    for (const { id, pick, battle } of stages) {
      const { forms, rounds } = battle
      if (forms.length > 1) continue
      const seen = new Set<string>()
      let turn = 0
      for (const { name, wait } of forms[0].acts) {
        turn += wait
        if (turn < pick * rounds) seen.add(name)
      }
      expect(seen, id).toEqual(new Set(forms[0].acts.map(({ name }) => name)))
    }
  })

  it.each(stages.map((stage) => [stage.id, stage] as const))('%s can be won', (id, stage) => {
    expect(new Set(stage.pool).size).toBe(stage.pool.length)
    for (const member of stage.pool) getUnit(member)
    expect(stage.first).toHaveLength(stage.pick)
    expect(new Set(stage.first).size).toBe(stage.pick)
    expect(stage.first.every((member) => stage.pool.includes(member))).toBe(true)
    expect(simulate(stage.battle, stage.first.map(getUnit)).won).toBe(false)

    const order = (solutions as Record<string, string[]>)[id]
    expect(new Set(order).size).toBe(stage.pick)
    expect(order.every((member) => stage.pool.includes(member))).toBe(true)
    const party = order.map(getUnit)
    const result = simulate(stage.battle, party)
    expect(result.won).toBe(true)
    expect(result.turns).toBe(stage.best)
    const { log, ...played } = simulate(stage.battle, party, true)
    expect({ ...played, log: [] }).toEqual(result)
    expect(log).toHaveLength(result.turns)
    expect(log.at(-1)?.after.hp).toEqual([result.hp, 0])
  })
})

describe('buff-de-buff progress', () => {
  it('unlocks one stage at a time across chapters and keeps every clear replayable', () => {
    for (let count = 0; count <= stages.length; count++) {
      const best = Object.fromEntries(stages.slice(0, count).map((stage) => [stage.id, stage.best]))
      const { cleared, upNext, canPlay } = stageProgress(best)
      expect(cleared).toBe(count)
      expect(upNext).toBe(stages.at(count))
      expect(stages.filter(canPlay)).toEqual(stages.slice(0, count + 1))
    }
  })

  it('keeps out-of-order clears replayable without unlocking the stages after them', () => {
    const { cleared, upNext, canPlay } = stageProgress({ '1-1': 3, '1-4': 5 })
    expect(cleared).toBe(2)
    expect(upNext?.id).toBe('1-2')
    expect(stages.filter(canPlay).map((stage) => stage.id)).toEqual(['1-1', '1-2', '1-4'])
  })
})

describe('buff-de-buff enemy turns', () => {
  const swing = { ...skill(hit(5)), name: '棒', wait: 2 }
  const follow = { ...skill(hit(10)), name: '棒', wait: 1 }
  const battle = dummy(100, { acts: [swing, follow] })

  it('ends the last round with a fatal strike even for a passive, incapacitated enemy', () => {
    const fight: Battle = {
      ...dummy(100, { start: { stun: 2, stop: 3 } }),
      start: { evade: 1, barrier: 999, endure: 1, counter: 999 },
      rounds: 2
    }
    const order = [skill({ do: 'delay', n: 4 }), idle]
    const preview = previewEffects(fight, order)
    expect(foeTurns(fight, 4, preview).get('final')?.act).toBe(finalStrike)
    const result = simulate(fight, order, true)
    expect(result).toMatchObject({ end: 'fell', turns: 4, hp: 0, dealt: 0 })
    expect(result.log.slice(0, 3)).toEqual(preview.slice(0, 3))
    expect(result.log[3].events).toMatchObject([
      { type: 'act', team: US },
      { type: 'act', team: FOE, name: finalStrike.name, final: true },
      { type: 'hit', team: US, amount: 100, hp: 0 }
    ])
    expect(result.log[3].after.hp).toEqual([0, 100])
    expect([...foeTurns(fight, 4, result.log).keys()]).toEqual(['final'])
  })

  it('keeps the regular attack and strikes with the form left after poison', () => {
    const fight = dummy(1, { acts: [follow], start: { poison: 1 } })
    fight.forms.push({ name: '次', art: 'imp', hp: 50, acts: [] })
    const { log } = simulate(fight, [idle], true)
    const moves = foeTurns(fight, 1, log)
    expect([...moves.keys()]).toEqual([1, 'final'])
    expect(moves.get(1)).toEqual({ form: fight.forms[0], act: follow })
    expect(moves.get('final')).toEqual({ form: fight.forms[1], act: finalStrike })
    expect(log[0].events.at(-1)).toMatchObject({ type: 'hit', team: US, amount: 90, hp: 0 })
  })

  it('omits the strike when poison wins on the last turn or the party already fell', () => {
    const poison = dummy(1, { start: { poison: 1 } })
    const win = simulate(poison, [idle], true)
    expect(win).toMatchObject({ won: true, turns: 1, hp: 100 })
    expect(foeTurns(poison, 1, win.log).size).toBe(0)
    const lethal = { ...battle, hp: 5 }
    const loss = simulate(lethal, [idle, idle, idle], true)
    expect(loss).toMatchObject({ end: 'fell', turns: 2, hp: 0 })
    expect([...foeTurns(lethal, 3, loss.log).keys()]).toEqual([2])
  })

  it('cycles through attack intervals across rounds without adding turns to the line', () => {
    expect([...foeTurns(dummy(), 6).keys()]).toEqual(['final'])
    const turns = foeTurns({ ...battle, rounds: 2 }, 6)
    expect([...turns.keys()]).toEqual([2, 3, 5, 6, 'final'])
    expect(turns.get(3)?.act).toBe(follow)
    expect(turns.get(5)?.act).toBe(swing)
  })

  it('carries delays forward and advances the schedule even when an attack is blocked', () => {
    const delay = skill({ do: 'delay', n: 1 }, inflict('stun', 1))
    const { log } = simulate(battle, [delay, idle, idle, idle], true)
    expect([...foeTurns(battle, 4, log.slice(0, 1)).keys()]).toEqual([3, 4, 'final'])
    const turns = foeTurns(battle, 4, log.slice(0, 3))
    expect(turns.get(3)).toMatchObject({ act: swing, blocked: 'stun' })
    expect(turns.get(4)?.act).toBe(follow)
    expect(foeTurns(battle, 4, log).get(4)?.act).toBe(follow)
  })

  it('uses the form present at the action, even when poison or an ally changes it that turn', () => {
    const fight = dummy(1, { acts: [follow], start: { poison: 1 } })
    fight.forms.push(
      { name: '次', art: 'imp', hp: 1, acts: [swing] },
      { name: '最後', art: 'ogre', hp: 50, acts: [follow] }
    )
    const { log } = simulate(fight, [idle, skill(hit(1))], true)
    expect(foeTurns(fight, 3, log.slice(0, 1)).get(3)?.form).toBe(fight.forms[1])
    const turns = foeTurns(fight, 2, log)
    expect(turns.get(1)?.form).toBe(fight.forms[0])
    expect(turns.get(2)?.form).toBe(fight.forms[2])
  })
})

describe('buff-de-buff lineup', () => {
  const order = ['a', 'b', 'c', 'd', 'e']
  const slots = Array.from({ length: 6 }, (_, i) => ({
    left: (i % 3) * 100,
    top: Math.floor(i / 3) * 100,
    width: 90,
    height: 90
  }))
  function drop(from: number, x: number, y: number) {
    const target = dropTarget(slots, order.length, x, y)
    return target && reorder(order, from, target)
  }

  it('swaps just the two members when dropped on a card', () => {
    expect(drop(0, 145, 145)).toEqual(['e', 'b', 'c', 'd', 'a'])
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('inserts into the indicated gap from either direction', () => {
    expect(drop(4, 195, 45)).toEqual(['a', 'b', 'e', 'c', 'd'])
    expect(drop(0, 95, 145)).toEqual(['b', 'c', 'd', 'a', 'e'])
  })

  it('treats both edges at a row break as the same gap', () => {
    expect(drop(0, 288, 45)).toEqual(['b', 'c', 'a', 'd', 'e'])
    expect(drop(0, 2, 145)).toEqual(['b', 'c', 'a', 'd', 'e'])
  })

  it('appends on an empty slot and ignores drops outside the line', () => {
    expect(drop(0, 245, 145)).toEqual(['b', 'c', 'd', 'e', 'a'])
    expect(drop(0, 145, -200)).toBeNull()
    expect(drop(0, 600, 45)).toBeNull()
  })

  it('keeps the original line on the source card or either adjacent gap', () => {
    expect(drop(1, 145, 45)).toBe(order)
    expect(drop(1, 95, 45)).toBe(order)
    expect(drop(1, 195, 45)).toBe(order)
  })
})

describe('buff-de-buff links', () => {
  it('carries a line in the address and back', () => {
    const order = units.slice(-20).map((unit) => unit.id)
    for (const stage of stages) {
      expect(decodeLine(encodeLine(stage.id, stage.first))).toEqual({
        stage: stage.id,
        order: stage.first
      })
    }
    expect(decodeLine('#5-1.00012r')).toEqual({
      stage: '5-1',
      order: ['warrior', 'swordsman', 'changeling']
    })
    expect(decodeLine(`#${encodeLine('5-1', order)}`)).toEqual({ stage: '5-1', order })
    expect(decodeLine('#2-3')).toEqual({ stage: '2-3', order: [] })
    expect(decodeLine('#zz')).toBeNull()
    expect(decodeLine('#1-1.zzzz0000')).toEqual({ stage: '1-1', order: ['warrior'] })
  })
})
