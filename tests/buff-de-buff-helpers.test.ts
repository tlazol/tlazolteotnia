import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CardContents, effectsText, traceEffects } from '#/components/buff-de-buff/lineup-effects'
import type { Op } from '#/lib/buff-de-buff/engine'
import { moveNote } from '#/lib/buff-de-buff/helpers'
import { stages } from '#/lib/buff-de-buff/stages'
import { type ActionCard, battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import { FACE_SIZE, faceCorner, paintUnit, UNIT_HEIGHT } from '#/lib/buff-de-buff/unit-art'
import { gain, hit, inflict, units } from '#/lib/buff-de-buff/units'
import solutions from './fixtures/buff-de-buff-solutions.json'

function fight(order: string[], ops: Op[] = [hit(8)], { wait = 2, rounds = 1 } = {}) {
  const act = { name: '棒', wait, spell: false, ops }
  const timeline = battleTimeline(
    { hp: 500, rounds, forms: [{ name: '的', art: 'slime', hp: 5000, acts: [act] }] },
    order
  )
  const cards = timeline.rounds.map((round) =>
    lineupCards(round, order.length).filter((card) => card.kind !== 'empty')
  )
  const find = (who: string, round = 0) => {
    const card = cards[round].find((card) =>
      card.kind === 'ally' ? card.unit.id === who : `foe-${card.at}` === who
    )
    if (!card) throw new Error(`No card for ${who}`)
    return card
  }
  return {
    find,
    /** Each face under a card: whose it is, its color, and whether it is dark. */
    faces: (who: string, round?: number) =>
      find(who, round).helpers.map(
        ({ giver, kind, idle }) => `${giver.name} ${kind}${idle ? ' idle' : ''}`
      ),
    note(who: string) {
      const card = find(who)
      if (card.kind !== 'ally' || !card.effects) return
      return moveNote(card.unit, card.effects, timeline.units)
        ?.map(({ text }) => text)
        .join('')
    }
  }
}

const draw = ({ effects, helpers }: ActionCard, trace?: 'dim') =>
  renderToStaticMarkup(createElement(CardContents, { card: effects, helpers, trace }))

describe('faces under a card', () => {
  it('shows who charges an attack only under the one who uses it', () => {
    const { faces } = fight(['mentor', 'priest', 'swordsman', 'warrior'])
    expect(faces('priest')).toEqual([])
    expect(faces('swordsman')).toEqual(['老師 buff', '僧侶 buff'])
    expect(faces('warrior')).toEqual(['僧侶 buff'])
  })

  it('leaves a debuff to the enemy who has it, not to the allies who profit from it', () => {
    const { faces, find } = fight(['wizard', 'warrior'])
    expect(find('warrior').effects?.usedFoeStatuses.map(({ id }) => id)).toEqual(['vulnerable'])
    expect(faces('warrior')).toEqual([])
    expect(faces('foe-2')).toEqual(['魔法使い debuff'])
    expect(faces('foe-final')).toEqual(['魔法使い debuff'])
  })

  it('shows the enemy under an ally it weakened', () => {
    const { faces } = fight(['warrior', 'monk', 'lancer'], [inflict('weak', 3)])
    expect(faces('monk')).toEqual([])
    expect(faces('lancer')).toEqual(['的 debuff'])
  })

  it('darkens a boost this action does not use, but never a defence', () => {
    const { faces } = fight(['priest', 'knight', 'wizard', 'warrior'])
    expect(faces('wizard')).toEqual(['騎士 buff', '僧侶 buff idle'])
    expect(faces('warrior')).toEqual(['僧侶 buff', '騎士 buff'])
  })

  it('keeps one face for someone whose effects reach into the next round', () => {
    const { faces } = fight(['priest', 'warrior'], undefined, { rounds: 2 })
    expect(faces('warrior', 1)).toEqual(['僧侶 buff'])
    expect(faces('priest', 1)).toEqual(['僧侶 buff idle'])
  })

  it('accounts for every status on a card, by a face or by its own icon', () => {
    for (const { id, battle } of stages) {
      const order = solutions[id as keyof typeof solutions]
      for (const round of battleTimeline(battle, order).rounds)
        for (const card of lineupCards(round, order.length)) {
          if (card.kind === 'empty' || !card.effects) continue
          const held = card.effects.marks.map((mark) => mark.id)
          for (const { given } of card.helpers) for (const id of given) expect(held).toContain(id)
          const covered = new Set(card.helpers.flatMap(({ given }) => given))
          const icons = draw(card).match(/bdb-status-icon/g) ?? []
          expect(icons).toHaveLength(held.filter((id) => !covered.has(id)).length)
        }
    }
  })
})

describe('faces and icons', () => {
  it('returns to icons while a card is open, and stays after a move', () => {
    const { find } = fight(['priest', 'warrior', 'swordsman'])
    const cards = [find('priest'), find('warrior'), find('swordsman')]
    const effects = cards.map((card) => card.effects)
    const [source] = effects
    if (!source) throw new Error('No effects')
    const strip = (glance: boolean) =>
      renderToStaticMarkup(
        createElement(CardContents, {
          card: cards[1].effects,
          helpers: cards[1].helpers,
          trace: traceEffects(source, effects, glance)?.links[1]
        })
      )
    expect(strip(true)).toContain('bdb-helper')
    expect(strip(true)).not.toContain('bdb-status-icon')
    expect(strip(false)).toContain('bdb-status-icon')
    expect(strip(false)).not.toContain('bdb-helper')
    expect(draw(cards[1], 'dim')).not.toContain('bdb-helper')
  })

  it("keeps the icons of the enemy's own buffs, which nobody gave", () => {
    const { find } = fight(['wizard', 'warrior', 'monk'], [gain('evade', 3)], { wait: 1 })
    const strip = draw(find('foe-2'))
    expect(strip.match(/bdb-status-icon/g)).toHaveLength(1)
    expect(strip.match(/bdb-helper/g)).toHaveLength(1)
  })

  it('names the givers for a screen reader', () => {
    const { effects, helpers } = fight(['mentor', 'wizard', 'swordsman']).find('swordsman')
    expect(effectsText(effects, helpers)).toBe('。味方のためる（老師から）、敵の脆弱')
  })

  it('cuts every face from inside the art', () => {
    for (const unit of units) {
      const art = paintUnit(unit)
      const { x, y } = faceCorner(art)
      expect(y + FACE_SIZE).toBeLessThanOrEqual(UNIT_HEIGHT)
      // The top row is clear of the head, and the next one is not.
      const row = (at: number) =>
        Array.from({ length: 12 }, (_, i) => art.filled(x + 3 + i, at)).filter(Boolean).length
      if (y < UNIT_HEIGHT - FACE_SIZE) expect(row(y + 1), unit.name).toBeGreaterThan(2)
    }
  })
})

describe('the word after a move', () => {
  it('names whoever gets the effect', () => {
    const { note } = fight(['mentor', 'priest', 'swordsman', 'warrior'])
    expect(note('mentor')).toBe('剣士に「ためる」！')
    expect(note('priest')).toBe('剣士と戦士に「攻撃力アップ」！')
  })

  it('names whom a boost was made for, and tells when it meets only others', () => {
    const mixed = ['sage', 'warrior', 'stormcaller', 'swordsman']
    expect(fight(mixed).note('sage')).toBe('雷術士に「魔力アップ」！')
    expect(fight(['sage', 'warrior']).note('sage')).toBe('戦士に「魔力アップ」（1.5倍）！')
    expect(fight(['warrior', 'sage']).note('sage')).toBe('「魔力アップ」を誰も使わない…')
  })

  it('names the enemy for a debuff and the party for a defence', () => {
    const { note } = fight(['wizard', 'knight', 'warrior'])
    expect(note('wizard')).toBe('敵に「脆弱」！')
    expect(note('knight')).toBe('味方に「守備アップ」！')
  })

  it('never calls poison or a defence unused, though no action uses them', () => {
    const { note, find } = fight(['poisoner', 'knight'], [], { wait: 9 })
    expect(find('poisoner').effects?.grants[0].targets).toEqual([])
    expect(note('poisoner')).toBe('敵に「毒」！')
    expect(note('knight')).toBe('味方に「守備アップ」！')
  })

  it('tells when nobody uses a boost', () => {
    expect(fight(['warrior', 'mentor']).note('mentor')).toBe('「ためる」を誰も使わない…')
  })

  it('tells an attacker who helps, including through the debuffs on the enemy', () => {
    const { note } = fight(['priest', 'wizard', 'warrior'])
    expect(note('warrior')).toBe('僧侶と魔法使いのおかげで強くなる！')
    expect(fight(['warrior', 'priest']).note('warrior')).toBe('誰の助けも受けていない…')
  })

  it('does not mistake what a hit adds under a buff for the skill itself', () => {
    const { note, find } = fight(['coach', 'monk'])
    expect(find('monk').effects?.grants.map(({ id }) => id)).toContain('strength')
    expect(note('monk')).toMatch(/のおかげで強くなる！$/)
  })

  it('shortens a long list of people', () => {
    const { note } = fight(['priest', 'warrior', 'swordsman', 'lancer'])
    expect(note('priest')).toBe('戦士と剣士、ほか1人に「攻撃力アップ」！')
  })
})
